"""
簡報用統計（可重現）：公告總數、機會類公告數、截至基準日仍開放的數量

資料來源：
  - 列表：重新讀取大葉大學校園公告列表（每個 pool 1 次請求）
  - 機會判定：data/raw（標題關鍵字）與 data/parsed（AI 判定 is_opportunity、截止時間）
輸出：data/stats.json 與終端機摘要

「仍開放」的判定：AI 解析的 deadline_at 晚於基準時間；AI 沒有截止時間時改用網頁「有效日期」結束日。
用法：
    .venv\\Scripts\\python stats.py --since 2026-08-01 --until 2026-12-16
"""
from __future__ import annotations

import argparse
import json
from datetime import datetime
from pathlib import Path

import scrape_dyu as S

ROOT = Path(__file__).resolve().parent
OUT = ROOT / "data" / "stats.json"
POOLS = {1: "校園公告（一般行政）", 5100: "資訊工程學系 最新消息"}


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--since", default="2026-08-01")
    ap.add_argument("--until", default="2026-12-16")
    ap.add_argument("--as-of", default=None, help="判斷是否仍開放的基準時間，預設為現在")
    args = ap.parse_args()
    as_of = datetime.fromisoformat(args.as_of) if args.as_of else datetime.now(S.TZ)
    if as_of.tzinfo is None:
        as_of = as_of.replace(tzinfo=S.TZ)
    lo, hi = args.since.replace("-", "/"), args.until.replace("-", "/")

    raw = {p.stem: json.loads(p.read_text(encoding="utf-8")) for p in (ROOT / "data" / "raw").glob("*.json")}
    parsed = {p.stem: json.loads(p.read_text(encoding="utf-8")) for p in (ROOT / "data" / "parsed").glob("*.json")}

    result = {"since": args.since, "until": args.until, "as_of": as_of.isoformat(timespec="minutes"), "pools": {}, "open_items": []}
    for pool, name in POOLS.items():
        items = S.fetch_list(S.date.fromisoformat(args.since), S.date.fromisoformat(args.until), pool)
        in_range = [it for it in items if lo <= it["update"][:10] <= hi]
        keyword = [it for it in in_range if S.guess_category(it["title"])]
        ids = [f"{S.SOURCE_CODE}-{it['ID']}" for it in keyword]
        ai_done = [i for i in ids if i in parsed]
        ai_opps = [i for i in ai_done if parsed[i].get("is_opportunity")]
        open_now = []
        for i in ids:
            ann = parsed.get(i, {}).get("announcement")
            if i in parsed and not parsed[i].get("is_opportunity"):
                continue
            deadline = ann.get("deadline_at") if ann else None
            basis = "AI 截止時間"
            if not deadline and i in raw and raw[i].get("valid_to"):
                deadline, basis = f"{raw[i]['valid_to']}T23:59:00+08:00", "網頁有效日期"
            if deadline and datetime.fromisoformat(deadline) > as_of:
                open_now.append(i)
                title = (ann or {}).get("title") or raw.get(i, {}).get("title")
                result["open_items"].append({"id": i, "pool": name, "title": title, "deadline": deadline, "basis": basis})
        result["pools"][name] = {
            "list_total_including_pinned": len(items),
            "published_in_range": len(in_range),
            "keyword_matched": len(keyword),
            "scraped": sum(1 for i in ids if i in raw),
            "ai_parsed": len(ai_done),
            "ai_confirmed_opportunity": len(ai_opps),
            "open_as_of": len(open_now),
        }

    OUT.write_text(json.dumps(result, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"基準時間 {result['as_of']}，範圍 {args.since} ~ {args.until}")
    for name, st in result["pools"].items():
        print(f"[{name}] 列表 {st['list_total_including_pinned']}（含置頂舊公告），範圍內發布 {st['published_in_range']}，"
              f"關鍵字符合 {st['keyword_matched']}，AI 已解析 {st['ai_parsed']}，AI 確認為機會 {st['ai_confirmed_opportunity']}，"
              f"仍開放 {st['open_as_of']}")
    for it in result["open_items"]:
        print(f"  開放中：{it['id']} 截止 {it['deadline'][:16]}（{it['basis']}）{it['title'][:40]}")
    print(f"→ {OUT}")


if __name__ == "__main__":
    main()
