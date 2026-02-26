import re
import json
import logging
import time
from datetime import datetime
from scrapling.fetchers import StealthyFetcher

from database import get_db, upsert_listing, start_scrape_run, finish_scrape_run

logger = logging.getLogger(__name__)

# --- Madlan Scraper ---

MADLAN_URL = "https://www.madlan.co.il/for-sale/תל-אביב-יפו-ישראל"


def _parse_price(text):
    """Extract numeric price from Hebrew price string like '₪2,500,000' or '2,500,000 ₪'."""
    if not text:
        return None
    digits = re.sub(r"[^\d]", "", text)
    return int(digits) if digits else None


def _parse_number(text):
    """Extract first number (int or float) from text."""
    if not text:
        return None
    match = re.search(r"[\d.]+", text)
    return float(match.group()) if match else None


def _extract_madlan_next_data(page):
    """Try to extract __NEXT_DATA__ JSON from Madlan page."""
    script = page.css('script#__NEXT_DATA__::text').get()
    if script:
        try:
            return json.loads(script)
        except json.JSONDecodeError:
            pass
    return None


def _scrape_madlan_from_html(page):
    """Parse Madlan listings from rendered HTML using data-auto attributes."""
    listings = []

    # Try finding listing cards by data-auto attributes
    cards = page.css('[data-auto="listed-bulletin-clickable"]')
    if not cards:
        # Fallback: look for any listing-like container with data-auto
        cards = page.find_all({'data-auto': True})
        cards = [c for c in cards if c.css('[data-auto="property-price"]')]

    if not cards:
        # Try broader approach - find price elements and walk up to card
        price_els = page.css('[data-auto="property-price"]')
        for price_el in price_els:
            # Walk up to find the listing card container
            card = price_el.find_ancestor(lambda e: (
                e.css('[data-auto="property-price"]') and
                e.css('[data-auto="property-address"]')
            ))
            if card and card not in cards:
                cards.append(card)

    for card in cards:
        try:
            price_el = card.css('[data-auto="property-price"]::text').get()
            rooms_el = card.css('[data-auto="property-rooms"]::text').get()
            size_el = card.css('[data-auto="property-size"]::text').get()
            address_el = card.css('[data-auto="property-address"]::text').get()
            type_el = card.css('[data-auto="property-class"]::text').get()

            # Extract link
            link = None
            link_el = card.css('a[href*="/listings/"]')
            if not link_el:
                link_el = card.css('a[data-auto="listed-bulletin-clickable"]')
            if link_el:
                href = link_el[0].attrib.get("href", "")
                link = f"https://www.madlan.co.il{href}" if href.startswith("/") else href

            # Parse address parts
            street, neighborhood = None, None
            if address_el:
                parts = address_el.split(",")
                street = parts[0].strip() if parts else None
                neighborhood = parts[1].strip() if len(parts) > 1 else None

            # Extract source_id from link
            source_id = None
            if link:
                match = re.search(r"/listings/([^/?]+)", link)
                if match:
                    source_id = match.group(1)

            if not source_id:
                # Generate an ID from address + price
                source_id = f"madlan_{hash(f'{address_el}_{price_el}')}"

            listing = {
                "address": address_el,
                "street": street,
                "neighborhood": neighborhood,
                "city": "תל אביב",
                "price": _parse_price(price_el),
                "rooms": _parse_number(rooms_el),
                "size_sqm": _parse_number(size_el),
                "property_type": type_el,
                "url": link,
                "raw": {
                    "price_text": price_el,
                    "rooms_text": rooms_el,
                    "size_text": size_el,
                    "address_text": address_el,
                    "type_text": type_el,
                }
            }
            listings.append((source_id, listing))
        except Exception as e:
            logger.warning(f"Failed to parse Madlan card: {e}")
            continue

    return listings


def _scrape_madlan_from_next_data(next_data):
    """Extract listings from Madlan's __NEXT_DATA__ JSON."""
    listings = []
    try:
        # Navigate the Next.js data structure
        props = next_data.get("props", {}).get("pageProps", {})
        dehydrated = props.get("dehydratedState", {})
        queries = dehydrated.get("queries", [])

        for query in queries:
            data = query.get("state", {}).get("data", {})
            if isinstance(data, dict):
                for key, value in data.items():
                    if isinstance(value, list):
                        for item in value:
                            if isinstance(item, dict) and ("price" in item or "address" in item):
                                source_id = item.get("id") or item.get("token") or str(hash(json.dumps(item, ensure_ascii=False, default=str)))
                                address_parts = item.get("address", {})
                                street = address_parts.get("street", {}).get("text", "") if isinstance(address_parts, dict) else str(address_parts)
                                neighborhood = address_parts.get("neighborhood", {}).get("text", "") if isinstance(address_parts, dict) else ""

                                listing = {
                                    "address": f"{street}, {neighborhood}".strip(", "),
                                    "street": street,
                                    "neighborhood": neighborhood,
                                    "city": "תל אביב",
                                    "price": item.get("price"),
                                    "rooms": item.get("rooms"),
                                    "size_sqm": item.get("squareMeter") or item.get("size"),
                                    "floor": item.get("floor"),
                                    "property_type": item.get("propertyType") or item.get("type"),
                                    "url": f"https://www.madlan.co.il/listings/{source_id}",
                                    "raw": item
                                }
                                listings.append((str(source_id), listing))
    except Exception as e:
        logger.warning(f"Failed to parse Madlan __NEXT_DATA__: {e}")

    return listings


def scrape_madlan():
    """Scrape Madlan listings for Tel Aviv."""
    run_id = start_scrape_run("madlan")
    new_count = 0
    price_changes = 0

    try:
        logger.info("Fetching Madlan page...")

        def scroll_page(page):
            """Scroll down to load more listings."""
            for _ in range(5):
                page.mouse.wheel(0, 3000)
                page.wait_for_timeout(1500)

        page = StealthyFetcher.fetch(
            MADLAN_URL,
            headless=True,
            network_idle=True,
            wait=3000,
            page_action=scroll_page,
            timeout=60000,
        )

        # Try __NEXT_DATA__ first
        next_data = _extract_madlan_next_data(page)
        if next_data:
            raw_listings = _scrape_madlan_from_next_data(next_data)
            logger.info(f"Extracted {len(raw_listings)} listings from Madlan __NEXT_DATA__")

        # Fall back to HTML parsing
        if not next_data or not raw_listings:
            raw_listings = _scrape_madlan_from_html(page)
            logger.info(f"Extracted {len(raw_listings)} listings from Madlan HTML")

        with get_db() as conn:
            for source_id, data in raw_listings:
                _, is_new, price_changed = upsert_listing(conn, "madlan", source_id, data)
                if is_new:
                    new_count += 1
                if price_changed:
                    price_changes += 1

        finish_scrape_run(run_id, "completed", len(raw_listings), new_count, price_changes)
        logger.info(f"Madlan scrape done: {len(raw_listings)} found, {new_count} new, {price_changes} price changes")
        return {"status": "ok", "found": len(raw_listings), "new": new_count, "price_changes": price_changes}

    except Exception as e:
        logger.error(f"Madlan scrape failed: {e}")
        finish_scrape_run(run_id, "failed", error_message=str(e))
        return {"status": "error", "error": str(e)}


# --- Yad2 Scraper ---

YAD2_URL = "https://www.yad2.co.il/realestate/forsale/tel-aviv-area"


def _extract_yad2_next_data(page):
    """Extract __NEXT_DATA__ JSON from Yad2 page."""
    script = page.css('script#__NEXT_DATA__::text').get()
    if script:
        try:
            return json.loads(script)
        except json.JSONDecodeError:
            pass
    return None


def _scrape_yad2_from_next_data(next_data):
    """Extract listings from Yad2's __NEXT_DATA__ JSON."""
    listings = []
    try:
        props = next_data.get("props", {}).get("pageProps", {})
        dehydrated = props.get("dehydratedState", {})
        queries = dehydrated.get("queries", [])

        for query in queries:
            state = query.get("state", {})
            data = state.get("data", {})

            # Yad2 may nest items in different keys
            items = []
            if isinstance(data, dict):
                for key, val in data.items():
                    if isinstance(val, list):
                        items.extend(val)
                    elif isinstance(val, dict):
                        for k2, v2 in val.items():
                            if isinstance(v2, list):
                                items.extend(v2)
            elif isinstance(data, list):
                items = data

            for item in items:
                if not isinstance(item, dict):
                    continue
                if not any(k in item for k in ("price", "token", "address", "rooms")):
                    continue

                token = item.get("token") or item.get("id") or item.get("orderId")
                if not token:
                    continue

                address = item.get("address", {})
                city_info = address.get("city", {}) if isinstance(address, dict) else {}
                area_info = address.get("area", {}) if isinstance(address, dict) else {}
                street_info = address.get("street", {}) if isinstance(address, dict) else {}
                house_num = address.get("house", {}).get("text", "") if isinstance(address, dict) else ""

                city = city_info.get("text", "") if isinstance(city_info, dict) else str(city_info)
                street = street_info.get("text", "") if isinstance(street_info, dict) else str(street_info)
                neighborhood = area_info.get("text", "") if isinstance(area_info, dict) else str(area_info)

                full_address = street
                if house_num:
                    full_address += f" {house_num}"
                if neighborhood:
                    full_address += f", {neighborhood}"
                if city:
                    full_address += f", {city}"

                # Parse rooms/floor/size from structured data or info lines
                rooms = item.get("rooms")
                floor = item.get("floor")
                size = item.get("squareMeter") or item.get("square_meters") or item.get("SquareMeter")

                # Sometimes data is nested differently
                if not rooms and "additionalDetails" in item:
                    details = item["additionalDetails"]
                    if isinstance(details, dict):
                        rooms = details.get("rooms")
                        floor = details.get("floor")
                        size = details.get("squareMeter")

                price = item.get("price")
                if isinstance(price, str):
                    price = _parse_price(price)

                listing = {
                    "address": full_address.strip(", "),
                    "street": street,
                    "neighborhood": neighborhood,
                    "city": city or "תל אביב",
                    "price": price,
                    "rooms": float(rooms) if rooms else None,
                    "size_sqm": float(size) if size else None,
                    "floor": int(floor) if floor else None,
                    "property_type": item.get("propertyGroup") or item.get("HomeTypeID_text"),
                    "url": f"https://www.yad2.co.il/realestate/item/{token}",
                    "raw": item
                }
                listings.append((str(token), listing))

    except Exception as e:
        logger.warning(f"Failed to parse Yad2 __NEXT_DATA__: {e}")

    return listings


def _scrape_yad2_from_html(page):
    """Parse Yad2 listings from rendered HTML."""
    listings = []

    # Try using data-nagish attribute (stable accessibility attr)
    cards = page.css('[data-nagish="feed-item-list-box"]')
    if not cards:
        # Fallback: look for card elements by class substring
        cards = page.find_all(lambda el: (
            el.tag == "div" and
            el.attrib.get("class", "") and
            "card" in el.attrib.get("class", "").lower()
        ))

    for i, card in enumerate(cards):
        try:
            # Price
            price_el = card.css('[class*="price_price"]::text').get()
            if not price_el:
                price_el = card.css('[class*="price"]::text').get()

            # Address / heading
            heading = card.css('[class*="item-data-content_heading"]::text').get()
            if not heading:
                heading = card.css('h2::text, h3::text, [class*="heading"]::text').get()

            # Info lines (rooms, floor, sqm)
            info_lines = card.css('[class*="item-data-content_itemInfoLine"]::text').getall()
            if not info_lines:
                info_lines = card.css('[class*="itemInfoLine"]::text').getall()

            # Extract link
            link = None
            link_el = card.css('a[href*="/realestate/item/"]')
            if link_el:
                href = link_el[0].attrib.get("href", "")
                link = f"https://www.yad2.co.il{href}" if href.startswith("/") else href

            # Parse source_id from link
            source_id = None
            if link:
                match = re.search(r"/item/([^/?]+)", link)
                if match:
                    source_id = match.group(1)
            if not source_id:
                source_id = f"yad2_html_{i}_{hash(f'{heading}_{price_el}')}"

            # Parse info line "3 rooms . floor 5 . 85 sqm"
            rooms, floor, size = None, None, None
            all_text = " ".join(info_lines) if info_lines else ""
            rooms_match = re.search(r"([\d.]+)\s*חדר", all_text)
            floor_match = re.search(r"קומה\s*(\d+)", all_text)
            size_match = re.search(r"(\d+)\s*מ\"ר", all_text)
            if rooms_match:
                rooms = float(rooms_match.group(1))
            if floor_match:
                floor = int(floor_match.group(1))
            if size_match:
                size = float(size_match.group(1))

            # Neighborhood from first info line
            neighborhood = None
            first_info = card.css('[class*="itemInfoLine"][class*="first"]::text').get()
            if first_info:
                parts = first_info.split(",")
                neighborhood = parts[0].strip() if parts else None

            listing = {
                "address": heading,
                "street": heading,
                "neighborhood": neighborhood,
                "city": "תל אביב",
                "price": _parse_price(price_el),
                "rooms": rooms,
                "size_sqm": size,
                "floor": floor,
                "url": link,
                "raw": {
                    "price_text": price_el,
                    "heading": heading,
                    "info_lines": info_lines,
                }
            }
            listings.append((source_id, listing))

        except Exception as e:
            logger.warning(f"Failed to parse Yad2 card #{i}: {e}")
            continue

    return listings


def scrape_yad2():
    """Scrape Yad2 listings for Tel Aviv area."""
    run_id = start_scrape_run("yad2")
    new_count = 0
    price_changes = 0

    try:
        logger.info("Fetching Yad2 page...")

        def scroll_page(page):
            """Scroll to load lazy content."""
            for _ in range(3):
                page.mouse.wheel(0, 2000)
                page.wait_for_timeout(1000)

        page = StealthyFetcher.fetch(
            YAD2_URL,
            headless=True,
            network_idle=True,
            wait=3000,
            page_action=scroll_page,
            timeout=60000,
        )

        # Try __NEXT_DATA__ first (preferred - structured data)
        next_data = _extract_yad2_next_data(page)
        raw_listings = []

        if next_data:
            raw_listings = _scrape_yad2_from_next_data(next_data)
            logger.info(f"Extracted {len(raw_listings)} listings from Yad2 __NEXT_DATA__")

        # Fall back to HTML parsing
        if not raw_listings:
            raw_listings = _scrape_yad2_from_html(page)
            logger.info(f"Extracted {len(raw_listings)} listings from Yad2 HTML")

        with get_db() as conn:
            for source_id, data in raw_listings:
                _, is_new, price_changed = upsert_listing(conn, "yad2", source_id, data)
                if is_new:
                    new_count += 1
                if price_changed:
                    price_changes += 1

        finish_scrape_run(run_id, "completed", len(raw_listings), new_count, price_changes)
        logger.info(f"Yad2 scrape done: {len(raw_listings)} found, {new_count} new, {price_changes} price changes")
        return {"status": "ok", "found": len(raw_listings), "new": new_count, "price_changes": price_changes}

    except Exception as e:
        logger.error(f"Yad2 scrape failed: {e}")
        finish_scrape_run(run_id, "failed", error_message=str(e))
        return {"status": "error", "error": str(e)}


def scrape_all():
    """Run both scrapers."""
    results = {}
    results["madlan"] = scrape_madlan()
    results["yad2"] = scrape_yad2()
    return results
