"""
可追蹤單位與單位公告時間軸（只存標題、日期、連結；一般公告不做 AI 解析）

來源：大葉大學校園公告系統 https://bulletin.dyu.edu.tw/
- 行政單位：全部在一般行政公告（pool_ID=1），以每則公告的 org_ID 區分發布單位。
- 系所：每個系所有自己的 pool_ID（5100=資訊工程學系 …，用 probe 掃描 51xx 得到）。
- 每個 pool 只請求 1 次列表頁（請求間隔 REQUEST_INTERVAL 秒）。

機會類公告（已由 parse_ai.py 解析、收錄在 feed/announcements.json）會在對應貼文加上
`announcement_id`，App 才能在動態牆顯示符合狀態與推薦理由。其他貼文只有標題、日期與原始連結。

輸出：
- feed/units.json                                    發布用
- mobile/src/core/data/bundled-units.json            App 內建（與上面相同）

用法：
    .venv\\Scripts\\python build_units.py --since 2026-08-01
"""
from __future__ import annotations

import argparse
import json
from datetime import date, datetime
from pathlib import Path

import scrape_dyu as S

ROOT = Path(__file__).resolve().parent
REPO = ROOT.parent
FEED_PATH = REPO / "feed" / "announcements.json"
OUT_PATHS = [REPO / "feed" / "units.json", REPO / "mobile" / "src" / "core" / "data" / "bundled-units.json"]

# 追蹤單位清單（id 一經發布就不要改，使用者的追蹤設定用 id 儲存）
OFFICES = [
    # (id, 名稱, 簡稱, org_ID)
    ("dyu-office-2700", "學生事務處", "學務處", "2700"),
    ("dyu-office-2400", "教務處", "教務處", "2400"),
    ("dyu-office-2900", "研究發展處", "研發處", "2900"),
    ("dyu-office-2950", "國際暨兩岸交流處", "國際處", "2950"),
]
# 公告分類（不是單位，但同樣是公開的公告池，學生會想追蹤）：(id, 名稱, 簡稱, pool_ID)
BOARDS = [
    ("dyu-board-4", "徵才／工讀公告", "徵才工讀", 4),
    ("dyu-board-21", "新生獎學金訊息", "新生獎學金", 21),
]
# 系所清單：pipeline/inputs/department_pools.json（由 pool_ID 探測得到，只含實際存在的 pool）
DEPT_FILE = ROOT / "inputs" / "department_pools.json"


# 既有單位的簡稱（id 與簡稱已發布，不改）；其餘系所直接用全名，避免縮寫出錯（例如「生物醫學系」）
LEGACY_SHORT = {"資訊工程學系": "資工系", "企業管理學系": "企管系", "資訊管理學系": "資管系", "會計資訊學系": "會計資訊系"}


def short_name(name: str) -> str:
    return LEGACY_SHORT.get(name, name)


def disambiguate(units: list[dict]) -> None:
    """不同 pool 但名稱相同（例如兩個「資訊管理學系」）時，在名稱後標示 pool，避免使用者分不出來"""
    from collections import Counter

    # 沿用上一版的單位名稱可能已帶後綴，要先去掉再判斷重名
    base = lambda u: u["name"].removesuffix(f"（pool {u['source']['pool_ID']}）")
    count = Counter(base(u) for u in units if u["kind"] == "department")
    for u in units:
        if u["kind"] == "department" and count[base(u)] > 1 and u["source"]["pool_ID"] != 5120:
            u["name"] = f"{base(u)}（pool {u['source']['pool_ID']}）"
            u["short_name"] = u["name"]


def load_departments() -> list[tuple[str, str, str, int]]:
    rows = json.loads(DEPT_FILE.read_text(encoding="utf-8"))
    return [(f"dyu-dept-{r['pool']}", r["name"], short_name(r["name"]), int(r["pool"])) for r in rows]


def post_url(msg_id: int, pool: int) -> str:
    return f"{S.BASE}index.php?msg_ID={msg_id}&pool_ID={pool}&isHidden=1&goBack=1"


def to_post(it: dict, unit_id: str, pool: int, opportunity_ids: set[str]) -> dict:
    pid = f"{S.SOURCE_CODE}-{it['ID']}"
    return {
        "id": pid,
        "unit_id": unit_id,
        "title": it["title"],
        "published_at": it["update"][:10].replace("/", "-"),
        "url": post_url(it["ID"], pool),
        # 只有已經過 AI 解析、確認為機會的公告才有；其餘為 null（不送 AI）
        "announcement_id": pid if pid in opportunity_ids else None,
    }


def load_lists(path: Path, since: str, until: str) -> dict[int, list[dict]]:
    """讀 scrape_all.py 本次執行存下的列表；沒有在裡面的 pool 代表這次抓取失敗。"""
    data = json.loads(path.read_text(encoding="utf-8"))
    if (data["since"], data["until"]) != (since, until):
        raise SystemExit(f"列表暫存檔的日期範圍不符（{data['since']}~{data['until']}），請重新執行 scrape_all.py")
    return {int(k): v for k, v in data["pools"].items()}


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--since", default="2026-08-01")
    ap.add_argument("--until", default=str(date.today()))
    ap.add_argument("--feed-only", action="store_true", help="只寫 feed/units.json，不動 App 內建資料")
    ap.add_argument("--lists", type=Path, help="沿用 scrape_all.py 存下的列表，不連網")
    args = ap.parse_args()
    since, until = date.fromisoformat(args.since), date.fromisoformat(args.until)

    feed = json.loads(FEED_PATH.read_text(encoding="utf-8"))
    opportunity_ids = {a["id"] for a in feed["announcements"]}

    units, posts = [], []
    # 上一版（已發布的）資料：抓取失敗的 pool 沿用，避免單位從 App 消失
    prev = json.loads(OUT_PATHS[0].read_text(encoding="utf-8")) if OUT_PATHS[0].exists() else {"units": [], "posts": []}
    cached = load_lists(args.lists, args.since, str(until)) if args.lists else None
    skipped = []

    def get_list(pool: int) -> list[dict] | None:
        if cached is not None:
            return cached.get(pool)
        try:
            return S.fetch_list(since, until, pool)
        except Exception as e:  # noqa: BLE001  單一單位失敗不影響其他單位
            print(f"  ✗ pool {pool} 擷取失敗：{e}")
            return None

    def keep_previous(uid: str) -> None:
        old = [u for u in prev["units"] if u["id"] == uid]
        if not old:
            return
        skipped.append(old[0]["name"])
        units.append(old[0])
        for p in prev["posts"]:
            if p["unit_id"] == uid:
                posts.append({**p, "announcement_id": p["id"] if p["id"] in opportunity_ids else None})

    pool1 = get_list(1)
    for uid, name, short, org in OFFICES:
        if pool1 is None:
            keep_previous(uid)
            continue
        units.append({"id": uid, "name": name, "short_name": short, "kind": "office", "source": {"pool_ID": 1, "org_ID": org}})
        mine = [i for i in pool1 if str(i.get("org_ID")) == org and args.since.replace("-", "/") <= i["update"][:10] <= str(until).replace("-", "/")]
        posts += [to_post(i, uid, 1, opportunity_ids) for i in mine]
        print(f"  {name}：{len(mine)} 則")

    for uid, name, short, pool, kind in [*[(*d, "department") for d in load_departments()], *[(*b, "office") for b in BOARDS]]:
        items = get_list(pool)
        if items is None:
            keep_previous(uid)
            continue
        mine = [i for i in items if args.since.replace("-", "/") <= i["update"][:10] <= str(until).replace("-", "/")]
        print(f"  {name}（pool {pool}）：{len(mine)} 則")
        if not mine:
            continue  # 這個學期沒有任何公告的單位不列入（有公告後下次更新會自動出現）
        units.append({"id": uid, "name": name, "short_name": short, "kind": kind, "source": {"pool_ID": pool, "org_ID": None}})
        posts += [to_post(i, uid, pool, opportunity_ids) for i in mine]
    if skipped:
        print("::warning title=沿用上一版::抓取失敗、沿用上一版資料的單位：" + "、".join(skipped))

    disambiguate(units)

    # 同一則公告可能同時發布在多個單位（例如兩個系所聯合公告）：每個單位各保留一筆，
    # App 的動態牆合併顯示時會依貼文 id 去重
    seen, uniq = set(), []
    for p in sorted(posts, key=lambda p: (p["published_at"], p["id"]), reverse=True):
        key = (p["unit_id"], p["id"])
        if key in seen:
            continue
        seen.add(key)
        uniq.append(p)

    out = {
        "schema_version": "1.0",
        "generated_at": datetime.now(S.TZ).isoformat(timespec="seconds"),
        "range": {"since": args.since, "until": str(until)},
        "note": "只收錄標題、日期、連結；一般公告不做 AI 解析。announcement_id 不為 null 者為已解析的機會公告。",
        "units": units,
        "posts": uniq,
    }
    for path in OUT_PATHS[:1] if args.feed_only else OUT_PATHS:
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(json.dumps(out, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    linked = sum(1 for p in uniq if p["announcement_id"])
    print(f"完成：{len(units)} 個單位、{len(uniq)} 則貼文（其中 {linked} 則為已解析的機會公告）")
    for u in units:
        n = sum(1 for p in uniq if p["unit_id"] == u["id"])
        print(f"  {u['short_name']}：{n}")


if __name__ == "__main__":
    main()
