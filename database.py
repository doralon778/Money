import sqlite3
import json
from datetime import datetime
from contextlib import contextmanager

DB_PATH = "listings.db"


def get_connection():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA journal_mode=WAL")
    conn.execute("PRAGMA foreign_keys=ON")
    return conn


@contextmanager
def get_db():
    conn = get_connection()
    try:
        yield conn
        conn.commit()
    finally:
        conn.close()


def init_db():
    with get_db() as conn:
        conn.executescript("""
            CREATE TABLE IF NOT EXISTS listings (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                source TEXT NOT NULL,           -- 'madlan' or 'yad2'
                source_id TEXT NOT NULL,         -- unique ID from the source site
                address TEXT,
                street TEXT,
                neighborhood TEXT,
                city TEXT DEFAULT 'תל אביב',
                price INTEGER,
                rooms REAL,
                size_sqm REAL,
                floor INTEGER,
                property_type TEXT,
                url TEXT,
                merge_group_id INTEGER,         -- links duplicates across sites
                first_seen_at TEXT NOT NULL,
                last_seen_at TEXT NOT NULL,
                is_active INTEGER DEFAULT 1,
                raw_data TEXT,                  -- JSON blob of all raw scraped fields
                UNIQUE(source, source_id)
            );

            CREATE TABLE IF NOT EXISTS price_history (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                listing_id INTEGER NOT NULL,
                price INTEGER NOT NULL,
                recorded_at TEXT NOT NULL,
                FOREIGN KEY (listing_id) REFERENCES listings(id)
            );

            CREATE TABLE IF NOT EXISTS scrape_runs (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                started_at TEXT NOT NULL,
                finished_at TEXT,
                source TEXT,
                status TEXT DEFAULT 'running',  -- running, completed, failed
                listings_found INTEGER DEFAULT 0,
                new_listings INTEGER DEFAULT 0,
                price_changes INTEGER DEFAULT 0,
                error_message TEXT
            );

            CREATE INDEX IF NOT EXISTS idx_listings_source ON listings(source);
            CREATE INDEX IF NOT EXISTS idx_listings_merge ON listings(merge_group_id);
            CREATE INDEX IF NOT EXISTS idx_listings_active ON listings(is_active);
            CREATE INDEX IF NOT EXISTS idx_price_history_listing ON price_history(listing_id);
        """)


def upsert_listing(conn, source, source_id, data):
    """Insert or update a listing. Returns (listing_id, is_new, price_changed)."""
    now = datetime.now().isoformat()

    existing = conn.execute(
        "SELECT id, price FROM listings WHERE source = ? AND source_id = ?",
        (source, source_id)
    ).fetchone()

    raw_json = json.dumps(data.get("raw", {}), ensure_ascii=False)

    if existing:
        old_price = existing["price"]
        new_price = data.get("price")
        price_changed = old_price != new_price and new_price is not None

        conn.execute("""
            UPDATE listings SET
                address = COALESCE(?, address),
                street = COALESCE(?, street),
                neighborhood = COALESCE(?, neighborhood),
                price = COALESCE(?, price),
                rooms = COALESCE(?, rooms),
                size_sqm = COALESCE(?, size_sqm),
                floor = COALESCE(?, floor),
                property_type = COALESCE(?, property_type),
                url = COALESCE(?, url),
                last_seen_at = ?,
                is_active = 1,
                raw_data = ?
            WHERE id = ?
        """, (
            data.get("address"), data.get("street"), data.get("neighborhood"),
            data.get("price"), data.get("rooms"), data.get("size_sqm"),
            data.get("floor"), data.get("property_type"), data.get("url"),
            now, raw_json, existing["id"]
        ))

        if price_changed and new_price is not None:
            conn.execute(
                "INSERT INTO price_history (listing_id, price, recorded_at) VALUES (?, ?, ?)",
                (existing["id"], new_price, now)
            )

        return existing["id"], False, price_changed
    else:
        cursor = conn.execute("""
            INSERT INTO listings
                (source, source_id, address, street, neighborhood, city,
                 price, rooms, size_sqm, floor, property_type, url,
                 first_seen_at, last_seen_at, raw_data)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """, (
            source, source_id,
            data.get("address"), data.get("street"), data.get("neighborhood"),
            data.get("city", "תל אביב"),
            data.get("price"), data.get("rooms"), data.get("size_sqm"),
            data.get("floor"), data.get("property_type"), data.get("url"),
            now, now, raw_json
        ))
        listing_id = cursor.lastrowid

        if data.get("price") is not None:
            conn.execute(
                "INSERT INTO price_history (listing_id, price, recorded_at) VALUES (?, ?, ?)",
                (listing_id, data["price"], now)
            )

        return listing_id, True, False


def get_all_listings(active_only=True, source=None):
    with get_db() as conn:
        query = "SELECT * FROM listings WHERE 1=1"
        params = []
        if active_only:
            query += " AND is_active = 1"
        if source:
            query += " AND source = ?"
            params.append(source)
        query += " ORDER BY last_seen_at DESC"
        return [dict(r) for r in conn.execute(query, params).fetchall()]


def get_price_history(listing_id):
    with get_db() as conn:
        rows = conn.execute(
            "SELECT price, recorded_at FROM price_history WHERE listing_id = ? ORDER BY recorded_at",
            (listing_id,)
        ).fetchall()
        return [dict(r) for r in rows]


def get_merged_listings():
    """Get listings grouped by merge_group_id, plus ungrouped ones."""
    with get_db() as conn:
        merged = conn.execute("""
            SELECT * FROM listings
            WHERE is_active = 1 AND merge_group_id IS NOT NULL
            ORDER BY merge_group_id, source
        """).fetchall()

        unmerged = conn.execute("""
            SELECT * FROM listings
            WHERE is_active = 1 AND merge_group_id IS NULL
            ORDER BY last_seen_at DESC
        """).fetchall()

        groups = {}
        for row in merged:
            gid = row["merge_group_id"]
            if gid not in groups:
                groups[gid] = []
            groups[gid].append(dict(row))

        return {
            "merged_groups": groups,
            "unmerged": [dict(r) for r in unmerged]
        }


def set_merge_group(listing_ids, group_id=None):
    """Merge listings together under a group ID."""
    with get_db() as conn:
        if group_id is None:
            result = conn.execute("SELECT MAX(merge_group_id) as m FROM listings").fetchone()
            group_id = (result["m"] or 0) + 1

        placeholders = ",".join("?" * len(listing_ids))
        conn.execute(
            f"UPDATE listings SET merge_group_id = ? WHERE id IN ({placeholders})",
            [group_id] + listing_ids
        )
        return group_id


def unmerge_listing(listing_id):
    with get_db() as conn:
        conn.execute("UPDATE listings SET merge_group_id = NULL WHERE id = ?", (listing_id,))


def get_scrape_runs(limit=20):
    with get_db() as conn:
        rows = conn.execute(
            "SELECT * FROM scrape_runs ORDER BY started_at DESC LIMIT ?", (limit,)
        ).fetchall()
        return [dict(r) for r in rows]


def start_scrape_run(source):
    with get_db() as conn:
        now = datetime.now().isoformat()
        cursor = conn.execute(
            "INSERT INTO scrape_runs (started_at, source, status) VALUES (?, ?, 'running')",
            (now, source)
        )
        return cursor.lastrowid


def finish_scrape_run(run_id, status="completed", listings_found=0, new_listings=0,
                      price_changes=0, error_message=None):
    with get_db() as conn:
        now = datetime.now().isoformat()
        conn.execute("""
            UPDATE scrape_runs SET
                finished_at = ?, status = ?, listings_found = ?,
                new_listings = ?, price_changes = ?, error_message = ?
            WHERE id = ?
        """, (now, status, listings_found, new_listings, price_changes, error_message, run_id))


def get_stats():
    with get_db() as conn:
        total = conn.execute("SELECT COUNT(*) as c FROM listings WHERE is_active = 1").fetchone()["c"]
        madlan = conn.execute("SELECT COUNT(*) as c FROM listings WHERE is_active = 1 AND source = 'madlan'").fetchone()["c"]
        yad2 = conn.execute("SELECT COUNT(*) as c FROM listings WHERE is_active = 1 AND source = 'yad2'").fetchone()["c"]
        merged = conn.execute("SELECT COUNT(DISTINCT merge_group_id) as c FROM listings WHERE merge_group_id IS NOT NULL").fetchone()["c"]
        changes = conn.execute("SELECT COUNT(*) as c FROM price_history").fetchone()["c"]
        last_run = conn.execute("SELECT * FROM scrape_runs ORDER BY started_at DESC LIMIT 1").fetchone()

        return {
            "total_active": total,
            "madlan_count": madlan,
            "yad2_count": yad2,
            "merged_groups": merged,
            "total_price_changes": changes,
            "last_run": dict(last_run) if last_run else None
        }
