"""全校範圍的統計（簡報用）：單位數、貼文數、機會公告數、仍開放的機會數。讀 feed/units.json 與 feed/announcements.json，不連網。"""
import json
from collections import Counter
from datetime import datetime, timedelta, timezone
from pathlib import Path

REPO = Path(__file__).resolve().parent.parent
units = json.loads((REPO / "feed" / "units.json").read_text(encoding="utf-8"))
feed = json.loads((REPO / "feed" / "announcements.json").read_text(encoding="utf-8"))["announcements"]
now = datetime.now(timezone(timedelta(hours=8))).isoformat(timespec="minutes")
posts = units["posts"]
linked = {p["announcement_id"] for p in posts if p["announcement_id"]}
is_open = [a for a in feed if a["deadline_at"] and a["deadline_at"] > now]
out = {
    "as_of": now,
    "range": units["range"],
    "units": len(units["units"]),
    "units_by_kind": dict(Counter(u["kind"] for u in units["units"])),
    "posts": len(posts),
    "unique_posts": len({p["id"] for p in posts}),
    "opportunities": len(feed),
    "opportunities_by_category": dict(Counter(a["category"] for a in feed)),
    "opportunities_linked_to_unit_posts": len(linked),
    "open_with_deadline": len(is_open),
    "no_deadline": sum(1 for a in feed if not a["deadline_at"]),
    "open_ids": [a["id"] for a in is_open],
}
(REPO / "pipeline" / "data" / "stats_overall.json").write_text(json.dumps(out, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
print(json.dumps(out, ensure_ascii=False, indent=2))
