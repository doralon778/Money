import logging
import threading
from flask import Flask, render_template, jsonify, request

from database import (
    init_db, get_all_listings, get_price_history, get_merged_listings,
    get_stats, get_scrape_runs, set_merge_group, unmerge_listing
)
from scrapers import scrape_madlan, scrape_yad2, scrape_all
from merger import auto_merge

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s"
)
logger = logging.getLogger(__name__)

app = Flask(__name__)

# Track running scrape jobs
_scrape_lock = threading.Lock()
_scrape_status = {"running": False, "source": None}


@app.route("/")
def index():
    stats = get_stats()
    runs = get_scrape_runs(limit=5)
    return render_template("index.html", stats=stats, runs=runs)


@app.route("/api/listings")
def api_listings():
    source = request.args.get("source")
    listings = get_all_listings(active_only=True, source=source)
    return jsonify(listings)


@app.route("/api/listings/merged")
def api_merged():
    data = get_merged_listings()
    return jsonify(data)


@app.route("/api/listings/<int:listing_id>/price-history")
def api_price_history(listing_id):
    history = get_price_history(listing_id)
    return jsonify(history)


@app.route("/api/scrape", methods=["POST"])
def api_scrape():
    source = request.json.get("source", "all") if request.json else "all"

    with _scrape_lock:
        if _scrape_status["running"]:
            return jsonify({"error": "A scrape is already running", "source": _scrape_status["source"]}), 409
        _scrape_status["running"] = True
        _scrape_status["source"] = source

    def run_scrape():
        try:
            if source == "madlan":
                result = scrape_madlan()
            elif source == "yad2":
                result = scrape_yad2()
            else:
                result = scrape_all()

            # Auto-merge after scraping
            try:
                auto_merge()
            except Exception as e:
                logger.warning(f"Auto-merge failed: {e}")

        finally:
            with _scrape_lock:
                _scrape_status["running"] = False
                _scrape_status["source"] = None

    thread = threading.Thread(target=run_scrape, daemon=True)
    thread.start()

    return jsonify({"status": "started", "source": source})


@app.route("/api/scrape/status")
def api_scrape_status():
    with _scrape_lock:
        return jsonify(_scrape_status)


@app.route("/api/merge", methods=["POST"])
def api_merge():
    listing_ids = request.json.get("listing_ids", [])
    if len(listing_ids) < 2:
        return jsonify({"error": "Need at least 2 listings to merge"}), 400
    group_id = set_merge_group(listing_ids)
    return jsonify({"group_id": group_id})


@app.route("/api/unmerge/<int:listing_id>", methods=["POST"])
def api_unmerge(listing_id):
    unmerge_listing(listing_id)
    return jsonify({"status": "ok"})


@app.route("/api/auto-merge", methods=["POST"])
def api_auto_merge():
    merged = auto_merge()
    return jsonify({"merged_count": len(merged), "groups": merged})


@app.route("/api/stats")
def api_stats():
    return jsonify(get_stats())


@app.route("/api/runs")
def api_runs():
    return jsonify(get_scrape_runs())


if __name__ == "__main__":
    init_db()
    app.run(host="0.0.0.0", port=5000, debug=True)
