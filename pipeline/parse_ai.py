"""
AI 解析公告 → 結構化 JSON（Gemini）

輸入：
  - pipeline/data/raw/*.json             （scrape_dyu.py 擷取的公開公告）
  - pipeline/inputs/manual/* + sources.json（使用者提供的海報、PDF）
輸出：
  - pipeline/data/parsed/<id>.json        （AI 解析結果 + 驗證結果，保留原文對照）
  - pipeline/data/parse_log.jsonl         （每次解析的成功／失敗紀錄，如實記錄錯誤）

隱私：這裡只處理學校的公開公告，不含任何使用者個人資料。
注意：Gemini 免費方案的輸入可能被 Google 用於改進產品；公告為公開資料，因此可接受。

用法：
    .venv\\Scripts\\python parse_ai.py              # 解析尚未解析或內容有變動的公告
    .venv\\Scripts\\python parse_ai.py --only dyu-bulletin-84662
    .venv\\Scripts\\python parse_ai.py --manual     # 只處理 inputs/manual
    .venv\\Scripts\\python parse_ai.py --dry-run    # 不呼叫 API，只列出要處理的項目
"""
from __future__ import annotations

import argparse
import hashlib
import json
import re
import os
import time
import unicodedata
from datetime import datetime, timedelta, timezone
from pathlib import Path

from dotenv import load_dotenv

ROOT = Path(__file__).resolve().parent
RAW_DIR = ROOT / "data" / "raw"
PARSED_DIR = ROOT / "data" / "parsed"
MANUAL_DIR = ROOT / "inputs" / "manual"
LOG_FILE = ROOT / "data" / "parse_log.jsonl"
PROMPT_FILE = ROOT / "prompts" / "parse_announcement.md"
TZ = timezone(timedelta(hours=8))

load_dotenv(ROOT.parent / ".env")
# 12/16 實測：gemini-3.8-flash 多次 503／504 逾時，flash-lite 約 9 秒完成，因此預設用 flash-lite
MODEL = os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite")
# 主模型忙碌（503／429）或逾時時依序改用的備援模型
FALLBACK_MODELS = [m.strip() for m in os.getenv("GEMINI_FALLBACK_MODELS", "gemini-3.6-flash").split(",") if m.strip()]
REQUEST_TIMEOUT_MS = int(os.getenv("GEMINI_TIMEOUT_MS", "120000"))
MAX_RETRIES = 3
API_INTERVAL = float(os.getenv("GEMINI_INTERVAL_SECONDS", "6"))  # 免費額度保守間隔

CATEGORIES = ["scholarship", "competition", "internship", "research", "activity", "other"]
DEGREES = ["bachelor", "master", "phd"]
ECONOMIC = ["low_income", "mid_low_income", "hardship"]
IDENTITIES = ["indigenous", "disabled", "disabled_parent", "new_resident_child", "single_parent_family", "international", "overseas_chinese"]
GOALS = ["graduate_school", "employment", "startup", "study_abroad", "certificate", "earn_money"]


def nullable(schema: dict) -> dict:
    return {"anyOf": [schema, {"type": "null"}]}


def str_list(enum: list[str] | None = None) -> dict:
    item = {"type": "string", "enum": enum} if enum else {"type": "string"}
    return {"type": "array", "items": item}


# AI 只負責「從原文抽取」的欄位；id、來源、附件、原文、雜湊等由程式填入。
AI_SCHEMA = {
    "type": "object",
    "properties": {
        "is_opportunity": {"type": "boolean"},
        "category": {"type": "string", "enum": CATEGORIES},
        "summary": {"type": "string"},
        "highlights": str_list(),
        "tags": str_list(),
        "deadline_at": nullable({"type": "string"}),
        "deadline_text": nullable({"type": "string"}),
        "starts_at": nullable({"type": "string"}),
        "benefit": {
            "type": "object",
            "properties": {"amount_twd": nullable({"type": "integer"}), "text": nullable({"type": "string"})},
            "required": ["amount_twd", "text"],
        },
        "eligibility": {
            "type": "object",
            "properties": {
                "departments": nullable(str_list()),
                "colleges": nullable(str_list()),
                "grades": nullable({"type": "array", "items": {"type": "integer"}}),
                "degrees": nullable(str_list(DEGREES)),
                "min_avg_score": nullable({"type": "number"}),
                "economic_status": nullable(str_list(ECONOMIC)),
                "identities": nullable(str_list(IDENTITIES)),
                "economic_or_identity": {"type": "boolean"},
                "other_conditions": str_list(),
                "source_text": nullable({"type": "string"}),
            },
            "required": ["departments", "colleges", "grades", "degrees", "min_avg_score", "economic_status", "identities", "economic_or_identity", "other_conditions", "source_text"],
        },
        "requirements": {
            "type": "object",
            "properties": {
                "interview": nullable({"type": "boolean"}),
                "online": nullable({"type": "boolean"}),
                "team_size": nullable(
                    {
                        "type": "object",
                        "properties": {"min": nullable({"type": "integer"}), "max": nullable({"type": "integer"})},
                        "required": ["min", "max"],
                    }
                ),
                "documents": str_list(),
            },
            "required": ["interview", "online", "team_size", "documents"],
        },
        "goal_tags": str_list(GOALS),
        "confidence": {"type": "string", "enum": ["high", "medium", "low"]},
        "issues": str_list(),
    },
    "required": [
        "is_opportunity", "category", "summary", "highlights", "tags", "deadline_at", "deadline_text", "starts_at",
        "benefit", "eligibility", "requirements", "goal_tags", "confidence", "issues",
    ],
}


def now_iso() -> str:
    return datetime.now(TZ).isoformat(timespec="seconds")


def log(entry: dict) -> None:
    LOG_FILE.parent.mkdir(parents=True, exist_ok=True)
    with LOG_FILE.open("a", encoding="utf-8") as f:
        f.write(json.dumps({"at": now_iso(), **entry}, ensure_ascii=False) + "\n")


# ── 輸入來源 ────────────────────────────────────
def load_raw_records() -> list[dict]:
    return [json.loads(p.read_text(encoding="utf-8")) for p in sorted(RAW_DIR.glob("*.json"))]


MIME = {".pdf": "application/pdf", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp"}


def load_manual_records() -> list[dict]:
    src_file = MANUAL_DIR / "sources.json"
    meta = {m["file"]: m for m in json.loads(src_file.read_text(encoding="utf-8"))} if src_file.exists() else {}
    records = []
    for f in sorted(MANUAL_DIR.iterdir()):
        if f.suffix.lower() not in MIME:
            continue
        data = f.read_bytes()
        digest = hashlib.sha256(data).hexdigest()[:16]
        m = meta.get(f.name, {})
        if m.get("duplicate_of"):
            print(f"  略過 {f.name}：與 {m['duplicate_of']} 相同")
            continue
        issues = [] if m.get("source_url") else ["來源網址待補（使用者提供的檔案，sources.json 未填 source_url）"]
        records.append(
            {
                "id": f"manual-{digest[:10]}",
                "source": {
                    "url": m.get("source_url") or "",
                    "site": "使用者提供的公告檔案",
                    "publisher": m.get("publisher") or None,
                    "published_at": m.get("published_at") or None,
                    "fetched_at": datetime.fromtimestamp(f.stat().st_mtime, TZ).isoformat(timespec="seconds"),
                },
                "title": m.get("title") or f.stem,
                "body": m.get("note") or "",
                "contact": None,
                "attachments": [
                    {"type": "pdf" if f.suffix.lower() == ".pdf" else "image", "url": m.get("source_url") or "", "name": f.name, "parsed": False,
                     "local_path": str(f.relative_to(ROOT)).replace("\\", "/"), "mime": MIME[f.suffix.lower()]}
                ],
                "raw_text": "",  # 由 AI 從檔案轉錄（見 transcript 欄位）
                "content_hash": digest,
                "scrape_issues": issues,
                "is_manual": True,
            }
        )
    return records


# ── 呼叫 Gemini ─────────────────────────────────
def build_parts(rec: dict, types):
    prompt = PROMPT_FILE.read_text(encoding="utf-8")
    text = (
        f"{prompt}\n標題：{rec['title']}\n發布單位：{rec['source'].get('publisher') or '未知'}\n"
        f"發布日期：{rec['source'].get('published_at') or '未知'}\n"
        f"網頁有效日期：{rec.get('valid_from') or '未知'} ~ {rec.get('valid_to') or '未知'}\n"
        f"今天日期：{datetime.now(TZ).date()}\n\n{rec.get('raw_text') or rec.get('body') or '（無網頁文字，請閱讀附件）'}"
    )
    parts = [types.Part.from_text(text=text)]
    attached = []
    for att in rec.get("attachments", []):
        lp = att.get("local_path")
        if not lp or not (ROOT / lp).exists() or att["type"] not in {"pdf", "image"}:
            continue
        mime = att.get("mime") or ("application/pdf" if att["type"] == "pdf" else "image/png")
        parts.append(types.Part.from_bytes(data=(ROOT / lp).read_bytes(), mime_type=mime))
        attached.append(att["url"] or att["name"])
    return parts, attached


def is_transient(e: Exception) -> bool:
    code = getattr(e, "code", None)
    name = type(e).__name__.lower()
    return code in (429, 500, 502, 503, 504) or "timeout" in name or "timeout" in str(e).lower()


def call_gemini(client, types, parts, schema: dict) -> tuple[dict, str, list[str]]:
    """回傳 (結果, 實際使用的模型, 重試紀錄)。暫時性錯誤會退避重試，仍失敗則換備援模型。"""
    attempts: list[str] = []
    for model in [MODEL, *FALLBACK_MODELS]:
        for n in range(MAX_RETRIES):
            try:
                resp = client.models.generate_content(
                    model=model,
                    contents=parts,
                    config=types.GenerateContentConfig(
                        temperature=0.1,
                        response_mime_type="application/json",
                        response_json_schema=schema,
                    ),
                )
                return json.loads(resp.text), model, attempts
            except Exception as e:  # noqa: BLE001
                attempts.append(f"{model} 第 {n + 1} 次：{type(e).__name__} {getattr(e, 'code', '')}".strip())
                if not is_transient(e):
                    raise
                wait = 10 * (2**n)
                print(f"    … {model} 暫時無法使用（{getattr(e, 'code', type(e).__name__)}），{wait} 秒後重試")
                time.sleep(wait)
    raise RuntimeError("所有模型皆暫時無法使用：" + "；".join(attempts))


# ── 驗證（AI 輸出不可直接信任） ────────────────────
def validate(ai: dict) -> list[str]:
    problems = []

    def check_iso(field: str):
        v = ai.get(field)
        if v is None:
            return
        try:
            dt = datetime.fromisoformat(v)
            if dt.tzinfo is None:
                problems.append(f"{field} 缺少時區：{v}")
        except ValueError:
            problems.append(f"{field} 不是有效的 ISO 8601：{v}")
            ai[field] = None

    check_iso("deadline_at")
    check_iso("starts_at")
    e = ai.get("eligibility", {})
    if e.get("grades"):
        bad = [g for g in e["grades"] if not 1 <= g <= 7]
        if bad:
            problems.append(f"年級數值異常：{bad}")
            e["grades"] = [g for g in e["grades"] if 1 <= g <= 7] or None
    for key in ("departments", "colleges", "grades", "degrees", "economic_status", "identities"):
        if e.get(key) == []:
            e[key] = None  # 空陣列視為不限
    if e.get("min_avg_score") is not None and not 0 < e["min_avg_score"] <= 100:
        problems.append(f"成績門檻異常：{e['min_avg_score']}")
        e["min_avg_score"] = None
    n = len(ai.get("summary", ""))
    if not 30 <= n <= 200:
        problems.append(f"摘要長度 {n} 字，超出建議範圍")
    return problems


# ── 資格證據檢查：AI 填的經濟條件／特殊身分，原文必須出現對應字詞 ──
# 12/16 實測：即使 Prompt 規定「只能填原文列出的項目」，AI 仍會自行加入（例：清寒優秀獎學金多了新住民子女、單親家庭）
EVIDENCE = {
    "economic_status": {
        "low_income": r"(?<!中)低收",
        "mid_low_income": r"中低收",
        "hardship": r"清寒|特殊境遇|變故|急難|經濟(困難|不利|弱勢|負擔|不寬裕|較不寬裕)|弱勢|家庭年收入|不利處境|助學金",
    },
    "identities": {
        "indigenous": r"原住民|原民",
        "disabled": r"身心障礙|身障",
        "disabled_parent": r"(身心障礙|身障)(人士|者)?子女",
        "new_resident_child": r"新住民|新移民|外籍配偶|陸籍配偶",
        "single_parent_family": r"單親",
        "international": r"境外|外籍生|國際(學)?生|外國學生",
        "overseas_chinese": r"僑生|港澳|陸生",
    },
}


def source_text(rec: dict, ai: dict | None = None) -> str:
    text = json.dumps(rec, ensure_ascii=False)
    if ai and rec.get("is_manual"):
        text += ai.get("transcript") or ""
    return text


def check_evidence(e: dict, text: str) -> list[str]:
    """移除原文找不到依據的經濟條件／特殊身分（就地修改 e），回傳問題描述。"""
    problems = []
    # PDF 擷取的文字常含相容漢字（看起來是「子女」，碼位不同）與斷行，比對前先正規化（text 是 JSON 字串，斷行為 \\n）
    text = unicodedata.normalize("NFKC", text).replace("\\n", "")
    for field, patterns in EVIDENCE.items():
        values = e.get(field)
        if not values:
            continue
        keep = [v for v in values if v not in patterns or re.search(patterns[v], text)]
        dropped = [v for v in values if v not in keep]
        if dropped:
            problems.append(f"原文找不到依據，已移除 {field}：{'、'.join(dropped)}")
            e[field] = keep or None
    if e.get("economic_or_identity") and not (e.get("economic_status") and e.get("identities")):
        e["economic_or_identity"] = False
    return problems


def to_announcement(rec: dict, ai: dict, attached: list[str], problems: list[str], model: str = MODEL) -> dict:
    attachments = []
    for att in rec.get("attachments", []):
        a = {k: att[k] for k in ("type", "url", "name") if k in att}
        a["parsed"] = (att.get("url") or att.get("name")) in attached
        attachments.append(a)
    raw_text = rec.get("raw_text") or ai.get("transcript") or ""
    return {
        "id": rec["id"],
        "is_mock": False,
        "title": rec["title"],
        "category": ai["category"],
        "summary": ai["summary"],
        "highlights": ai["highlights"][:5],
        "tags": ai["tags"][:6],
        "deadline_at": ai["deadline_at"],
        "deadline_text": ai["deadline_text"],
        "starts_at": ai["starts_at"],
        "benefit": ai["benefit"],
        "eligibility": ai["eligibility"],
        "requirements": ai["requirements"],
        "goal_tags": ai["goal_tags"],
        "attachments": attachments,
        "source": rec["source"],
        "contact": rec.get("contact"),
        "ai": {
            "model": model,
            "parsed_at": now_iso(),
            "confidence": ai["confidence"],
            "issues": [*rec.get("scrape_issues", []), *ai["issues"], *[f"[程式驗證] {p}" for p in problems]],
        },
        "raw_text": raw_text,
        "content_hash": rec["content_hash"],
        "revision": 1,
        "changes": [],
    }


def recheck(records: list[dict]) -> None:
    n = 0
    for rec in records:
        out = PARSED_DIR / f"{rec['id']}.json"
        if not out.exists():
            continue
        doc = json.loads(out.read_text(encoding="utf-8"))
        ann = doc["announcement"]
        problems = check_evidence(ann["eligibility"], source_text(rec, doc.get("ai_raw_output")))
        if problems:
            ann["ai"]["issues"] += [f"[程式驗證] {p}" for p in problems]
            out.write_text(json.dumps(doc, ensure_ascii=False, indent=2), encoding="utf-8")
            log({"id": rec["id"], "status": "recheck", "problems": problems})
            print(f"  ⚠ {rec['id']} {rec['title'][:30]}：{'；'.join(problems)}")
            n += 1
    print(f"證據檢查完成：{n} 則有修正")


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--only", nargs="*")
    ap.add_argument("--manual", action="store_true")
    ap.add_argument("--force", action="store_true", help="已解析且內容未變的也重新解析")
    ap.add_argument("--dry-run", action="store_true")
    ap.add_argument("--recheck", action="store_true", help="不呼叫 AI，只對已解析結果重跑資格證據檢查")
    args = ap.parse_args()

    records = load_manual_records() if args.manual else load_raw_records() + load_manual_records()
    if args.recheck:
        recheck(records)
        return
    if args.only:
        records = [r for r in records if r["id"] in args.only]

    todo = []
    for r in records:
        out = PARSED_DIR / f"{r['id']}.json"
        if out.exists() and not args.force:
            old = json.loads(out.read_text(encoding="utf-8"))
            if old.get("announcement", {}).get("content_hash") == r["content_hash"]:
                continue
        todo.append(r)
    print(f"待解析 {len(todo)} 則（模型：{MODEL}）")
    if args.dry_run:
        for r in todo:
            print(" -", r["id"], r["title"][:50])
        return

    key = os.getenv("GEMINI_API_KEY")
    if not key:
        raise SystemExit("找不到 GEMINI_API_KEY：請把 key 放進專案根目錄的 .env（參考 .env.example）")

    from google import genai
    from google.genai import types

    client = genai.Client(api_key=key, http_options=types.HttpOptions(timeout=REQUEST_TIMEOUT_MS))
    PARSED_DIR.mkdir(parents=True, exist_ok=True)
    ok = fail = 0
    for i, rec in enumerate(todo):
        if i:
            time.sleep(API_INTERVAL)
        schema = AI_SCHEMA
        if rec.get("is_manual"):
            # 使用者提供的檔案沒有網頁文字：請 AI 同時轉錄原文，供原文對照
            schema = json.loads(json.dumps(AI_SCHEMA))
            schema["properties"]["title"] = {"type": "string"}
            schema["properties"]["transcript"] = {"type": "string"}
            schema["required"] += ["title", "transcript"]
        try:
            parts, attached = build_parts(rec, types)
            if rec.get("is_manual"):
                parts[0] = types.Part.from_text(
                    text=parts[0].text + "\n\n另外請輸出 `title`（公告或活動的正式名稱）與 `transcript`（檔案中與申請相關文字的忠實轉錄，最多 3000 字）。"
                )
            ai, used_model, attempts = call_gemini(client, types, parts, schema)
            if rec.get("is_manual") and ai.get("title"):
                rec["title"] = ai["title"]
            raw_ai = json.loads(json.dumps(ai))  # 保留 AI 原始輸出（validate 會修正 ai）
            problems = validate(ai)
            problems += check_evidence(ai.get("eligibility", {}), source_text(rec, ai))
            ann = to_announcement(rec, ai, attached, problems, used_model)
            out = PARSED_DIR / f"{rec['id']}.json"
            out.write_text(
                json.dumps({"is_opportunity": ai["is_opportunity"], "announcement": ann, "ai_raw_output": raw_ai}, ensure_ascii=False, indent=2),
                encoding="utf-8",
            )
            ok += 1
            log({"id": rec["id"], "status": "ok", "model": used_model, "retries": attempts, "is_opportunity": ai["is_opportunity"], "confidence": ai["confidence"], "problems": problems})
            print(f"  ✓ {rec['id']} ({used_model}) {'機會' if ai['is_opportunity'] else '非機會'} [{ai['category']}] 信心 {ai['confidence']} {('⚠ ' + '；'.join(problems)) if problems else ''}")
        except Exception as e:  # noqa: BLE001
            fail += 1
            log({"id": rec["id"], "status": "error", "model": MODEL, "error": f"{type(e).__name__}: {e}"})
            print(f"  ✗ {rec['id']} 解析失敗：{type(e).__name__}: {e}")
    print(f"完成：成功 {ok}、失敗 {fail}；紀錄見 {LOG_FILE}")


if __name__ == "__main__":
    main()
