"""
Merge/dedup logic for listings that appear on both Madlan and Yad2.
Uses fuzzy matching on address + property attributes (rooms, size, price).
"""
import re
import logging
from database import get_db, set_merge_group

logger = logging.getLogger(__name__)


def normalize_address(address):
    """Normalize Hebrew address for comparison."""
    if not address:
        return ""
    text = address.strip()
    # Remove common prefixes/suffixes
    text = re.sub(r"[,،.]+$", "", text)
    # Normalize whitespace
    text = re.sub(r"\s+", " ", text)
    # Remove city name suffixes for comparison
    for city in ["תל אביב", "תל אביב יפו", "תל-אביב", "תל-אביב-יפו", "tel aviv", "Tel Aviv"]:
        text = text.replace(city, "").strip(", ")
    return text.strip()


def extract_street_and_number(address):
    """Extract street name and house number from address."""
    if not address:
        return "", ""
    normalized = normalize_address(address)
    parts = normalized.split(",")
    street_part = parts[0].strip()

    # Try to separate number from street
    match = re.search(r"(\d+)", street_part)
    if match:
        number = match.group(1)
        street = street_part[:match.start()].strip()
        return street, number

    return street_part, ""


def address_similarity(addr1, addr2):
    """Compare two addresses, return similarity score 0-1."""
    n1 = normalize_address(addr1)
    n2 = normalize_address(addr2)

    if not n1 or not n2:
        return 0.0

    # Exact match after normalization
    if n1 == n2:
        return 1.0

    street1, num1 = extract_street_and_number(addr1)
    street2, num2 = extract_street_and_number(addr2)

    # Same street and number
    if street1 and street2 and num1 and num2:
        if street1 == street2 and num1 == num2:
            return 1.0
        if street1 == street2:
            return 0.7

    # Check if one contains the other
    if n1 in n2 or n2 in n1:
        return 0.8

    # Token-level overlap (Jaccard)
    tokens1 = set(n1.split())
    tokens2 = set(n2.split())
    if not tokens1 or not tokens2:
        return 0.0

    intersection = tokens1 & tokens2
    union = tokens1 | tokens2
    return len(intersection) / len(union)


def price_similarity(p1, p2):
    """Compare two prices, return similarity score 0-1."""
    if p1 is None or p2 is None:
        return 0.0
    if p1 == 0 or p2 == 0:
        return 0.0
    ratio = min(p1, p2) / max(p1, p2)
    return ratio


def attributes_match(listing1, listing2):
    """
    Score how likely two listings are the same property.
    Returns score 0-1.
    """
    scores = []
    weights = []

    # Address similarity (most important)
    addr_score = address_similarity(listing1.get("address"), listing2.get("address"))
    scores.append(addr_score)
    weights.append(4.0)

    # Street-level match
    street_score = address_similarity(listing1.get("street"), listing2.get("street"))
    scores.append(street_score)
    weights.append(2.0)

    # Room count (exact or close match)
    r1 = listing1.get("rooms")
    r2 = listing2.get("rooms")
    if r1 is not None and r2 is not None:
        if r1 == r2:
            scores.append(1.0)
        elif abs(r1 - r2) <= 0.5:
            scores.append(0.7)
        else:
            scores.append(0.0)
        weights.append(2.0)

    # Size similarity
    s1 = listing1.get("size_sqm")
    s2 = listing2.get("size_sqm")
    if s1 and s2 and s1 > 0 and s2 > 0:
        size_ratio = min(s1, s2) / max(s1, s2)
        scores.append(size_ratio if size_ratio > 0.85 else 0.0)
        weights.append(2.0)

    # Price similarity (less weight - prices can differ between sites)
    p1 = listing1.get("price")
    p2 = listing2.get("price")
    if p1 and p2:
        p_score = price_similarity(p1, p2)
        scores.append(p_score if p_score > 0.9 else 0.0)
        weights.append(1.0)

    if not weights:
        return 0.0

    weighted_sum = sum(s * w for s, w in zip(scores, weights))
    return weighted_sum / sum(weights)


def auto_merge(threshold=0.65):
    """
    Automatically find and merge listings that appear on both sites.
    Returns list of merged groups.
    """
    with get_db() as conn:
        madlan = conn.execute(
            "SELECT * FROM listings WHERE source = 'madlan' AND is_active = 1 AND merge_group_id IS NULL"
        ).fetchall()
        yad2 = conn.execute(
            "SELECT * FROM listings WHERE source = 'yad2' AND is_active = 1 AND merge_group_id IS NULL"
        ).fetchall()

    madlan = [dict(r) for r in madlan]
    yad2 = [dict(r) for r in yad2]

    merged = []
    used_yad2 = set()

    for m in madlan:
        best_score = 0.0
        best_match = None

        for y in yad2:
            if y["id"] in used_yad2:
                continue

            score = attributes_match(m, y)
            if score > best_score:
                best_score = score
                best_match = y

        if best_match and best_score >= threshold:
            group_id = set_merge_group([m["id"], best_match["id"]])
            used_yad2.add(best_match["id"])
            merged.append({
                "group_id": group_id,
                "score": best_score,
                "madlan": m,
                "yad2": best_match
            })
            logger.info(
                f"Merged: {m['address']} <-> {best_match['address']} (score={best_score:.2f})"
            )

    return merged
