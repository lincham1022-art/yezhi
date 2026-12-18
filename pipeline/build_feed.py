"""
組合發布用的靜態 JSON，並偵測更新

輸入：pipeline/data/parsed/*.json（只收 is_opportunity = true）
輸出：
  - feed/announcements.json                    （發布用，之後放 GitHub Pages）
  - mobile/src/core/data/bundled-feed.json      （App 內建資料，同一份內容）
  - pipeline/data/review.md                     （人工檢查表：AI 解析結果 vs 原文）

更新偵測：與上一版 feed 比較 content_hash；有變動時 revision + 1，並寫入 changes。
"""
from __future__ import annotations

import argparse
import json
import re
from datetime import datetime, timedelta, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent
PARSED_DIR = ROOT / "data" / "parsed"
FEED_FILE = ROOT.parent / "feed" / "announcements.json"
BUNDLED_FILE = ROOT.parent / "mobile" / "src" / "core" / "data" / "bundled-feed.json"
REVIEW_FILE = ROOT / "data" / "review.md"
OVERRIDES_FILE = ROOT / "inputs" / "manual_overrides.json"
TZ = timezone(timedelta(hours=8))


def describe_changes(old: dict, new: dict) -> list[str]:
    changes = []
    if old.get("deadline_at") != new.get("deadline_at"):
        changes.append(f"截止時間由 {old.get('deadline_text') or old.get('deadline_at') or '未定'} 改為 {new.get('deadline_text') or new.get('deadline_at') or '未定'}")
    if old.get("eligibility") != new.get("eligibility"):
        changes.append("申請資格有變動")
    if old.get("benefit") != new.get("benefit"):
        changes.append("獎勵內容有變動")
    if not changes:
        changes.append("公告內容已更新")
    return changes


def load_overrides() -> dict[str, list[dict]]:
    """人工修正（對照原文後的更正）。放在 inputs/manual_overrides.json，不會被重新解析覆蓋；每次產生 feed 時套用，並記錄在 review.md。"""
    out: dict[str, list[dict]] = {}
    if OVERRIDES_FILE.exists():
        for o in json.loads(OVERRIDES_FILE.read_text(encoding="utf-8")):
            out.setdefault(o["id"], []).append(o)
    return out


def apply_overrides(a: dict, overrides: list[dict]) -> list[str]:
    notes = []
    for o in overrides:
        if o.get("exclude"):
            continue
        for path, value in o["set"].items():
            obj = a
            *parents, leaf = path.split(".")
            for k in parents:
                obj = obj[k]
            before = obj[leaf]
            obj[leaf] = value
            notes.append(f"人工修正 {path}：{before!r} → {value!r}｜{o['reason']}（{o['by']}，{o['at']}）")
    return notes


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--since", default="2026-08-01", help="只收錄此日期之後發布的公告（排除置頂的舊公告）")
    args = ap.parse_args()
    previous = {}
    if FEED_FILE.exists():
        previous = {a["id"]: a for a in json.loads(FEED_FILE.read_text(encoding="utf-8"))["announcements"]}

    overrides = load_overrides()
    corrections: dict[str, list[str]] = {}
    announcements, skipped, out_of_range, excluded = [], [], [], []
    for p in sorted(PARSED_DIR.glob("*.json")):
        d = json.loads(p.read_text(encoding="utf-8"))
        a = d["announcement"]
        if not d.get("is_opportunity"):
            skipped.append(a)
            continue
        published = a["source"].get("published_at")
        if published and published < args.since:
            out_of_range.append(a)
            continue
        if any(o.get("exclude") for o in overrides.get(a["id"], [])):
            excluded.append((a, [o["reason"] for o in overrides[a["id"]] if o.get("exclude")][0]))
            continue
        if a["id"] in overrides:
            corrections[a["id"]] = apply_overrides(a, overrides[a["id"]])
        old = previous.get(a["id"])
        if old:
            if old["content_hash"] != a["content_hash"]:
                a["revision"] = old.get("revision", 1) + 1
                a["changes"] = describe_changes(old, a)
            else:
                a["revision"] = old.get("revision", 1)
                a["changes"] = old.get("changes", [])
        announcements.append(a)

    # 去除重複：同一標題（去掉空白與轉知標記）只保留最新發布的一則
    announcements.sort(key=lambda a: a["source"].get("published_at") or "", reverse=True)
    seen, unique, duplicates = set(), [], []
    for a in announcements:
        key = re.sub(r"[\s◇◆《》〈〉()（）\[\]]|轉知|訊息", "", a["title"])
        if key in seen:
            duplicates.append(a)
            continue
        seen.add(key)
        unique.append(a)
    announcements = unique
    feed = {
        "schema_version": "1.0",
        "generated_at": datetime.now(TZ).isoformat(timespec="seconds"),
        "is_mock": False,
        "note": "真實公告：擷取自大葉大學公開公告頁面與使用者提供的公告檔案，由 AI（Gemini）解析成結構化資料。"
        "AI 解析可能有誤，請以原始公告為準。",
        "announcements": announcements,
    }
    text = json.dumps(feed, ensure_ascii=False, indent=2)
    for f in (FEED_FILE, BUNDLED_FILE):
        f.parent.mkdir(parents=True, exist_ok=True)
        f.write_text(text + "\n", encoding="utf-8")

    # 人工檢查表
    lines = [f"# AI 解析人工檢查表（{feed['generated_at']}）", "", f"收錄 {len(announcements)} 則；判定為非機會而排除 {len(skipped)} 則。", ""]
    for a in announcements:
        e = a["eligibility"]
        lines += [
            f"## {a['title']}",
            f"- ID：`{a['id']}`｜類別：{a['category']}｜信心：{a['ai']['confidence']}｜模型：{a['ai']['model']}",
            f"- 原始公告：{a['source']['url'] or '（來源網址待補）'}（擷取 {a['source']['fetched_at']}）",
            f"- 摘要：{a['summary']}",
            f"- 截止：{a['deadline_at']}（原文：{a['deadline_text']}）",
            f"- 金額：{a['benefit']}",
            f"- 資格：系 {e['departments']}／院 {e['colleges']}／年級 {e['grades']}／學制 {e['degrees']}／成績 {e['min_avg_score']}／"
            f"經濟 {e['economic_status']}／身分 {e['identities']}",
            f"- 其他條件：{e['other_conditions']}",
            f"- 面試 {a['requirements']['interview']}｜線上 {a['requirements']['online']}｜組隊 {a['requirements']['team_size']}",
            f"- 標籤：{a['tags']}｜目標：{a['goal_tags']}",
            f"- 解析問題：{a['ai']['issues'] or '無'}",
            *[f"- ✏️ {n}" for n in corrections.get(a["id"], [])],
            "- 人工檢查：⬜ 正確　⬜ 有誤（請寫明）",
            "",
            "<details><summary>資格原文</summary>",
            "",
            (e.get("source_text") or "（無）"),
            "",
            "</details>",
            "",
        ]
    if excluded:
        lines += ["## 人工排除（inputs/manual_overrides.json 的 exclude；AI 解析為機會，但不適用於在學學生或不是可申請的機會）", ""] + [
            f"- `{a['id']}` {a['title']}｜{why}" for a, why in excluded] + [""]
    if corrections:
        lines += ["## 人工修正紀錄（inputs/manual_overrides.json）", ""] + [f"- `{i}` {n}" for i, ns in corrections.items() for n in ns] + [""]
    if out_of_range:
        lines += [f"## 發布日期早於 {args.since} 的置頂舊公告（未收錄）", ""] + [
            f"- `{a['id']}`（{a['source'].get('published_at')}）{a['title']}" for a in out_of_range] + [""]
    if duplicates:
        lines += ["## 重複公告（未收錄）", ""] + [f"- `{a['id']}` {a['title']}" for a in duplicates] + [""]
    if skipped:
        lines += ["## 判定為非機會（未收錄）", ""] + [f"- `{a['id']}` {a['title']}" for a in skipped]
    REVIEW_FILE.write_text("\n".join(lines) + "\n", encoding="utf-8")
    print(f"feed：{len(announcements)} 則 → {FEED_FILE}\nApp 內建：{BUNDLED_FILE}\n檢查表：{REVIEW_FILE}")


if __name__ == "__main__":
    main()
