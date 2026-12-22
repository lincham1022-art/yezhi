"""
大葉大學校園公告擷取（只抓公開頁面）

來源：https://bulletin.dyu.edu.tw/（一般行政公告 pool_ID=1）
- 列表頁把公告清單以 JSON 內嵌在 `var data = '...'`，不需要瀏覽器即可取得。
- 依標題關鍵字挑出獎學金、競賽、實習、研究計畫類的「申請／徵件」公告（排除名單、成績公布）。
- 每個請求間隔 REQUEST_INTERVAL 秒，避免造成學校網站負擔。
- 輸出：pipeline/data/raw/<id>.json（原文、附件文字、來源網址、擷取時間）。附件檔案存 pipeline/cache/（不 commit）。

用法：
    .venv\\Scripts\\python scrape_dyu.py --since 2026-09-01 --limit 25
"""
from __future__ import annotations

import argparse
import base64
import hashlib
import html
import io
import json
import re
import time
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from urllib.parse import unquote, urljoin

import requests
from bs4 import BeautifulSoup
from pypdf import PdfReader

BASE = "https://bulletin.dyu.edu.tw/"
SITE_NAMES = {
    1: "大葉大學校園公告（一般行政）",
    5100: "大葉大學資訊工程學系 最新消息",
    5110: "大葉大學企業管理學系 最新消息",
    5120: "大葉大學資訊管理學系 最新消息",
    5140: "大葉大學會計資訊學系 最新消息",
}
SOURCE_CODE = "dyu-bulletin"
REQUEST_INTERVAL = 3.0  # 秒
MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024
TZ = timezone(timedelta(hours=8))
HEADERS = {"User-Agent": "Mozilla/5.0 (compatible; campus-opportunity-student-project; contact via school)"}

ROOT = Path(__file__).resolve().parent
RAW_DIR = ROOT / "data" / "raw"
CACHE_DIR = ROOT / "cache" / "attachments"

INCLUDE = {
    "scholarship": ["獎學金", "助學金", "獎助", "補助", "獎勵金", "勵學", "學雜費減免"],
    "competition": ["競賽", "比賽", "大賽", "徵件", "徵選", "創作獎勵"],
    "internship": ["實習", "工讀計畫"],
    "research": ["專題研究", "研究計畫"],
    "activity": ["年會", "營隊", "人才培訓", "開放申請"],
}
EXCLUDE = ["週會", "幹部研習", "口試", "面試通知", "課程進度", "開課", "問卷", "畢業證書", "名單", "獲獎", "得獎", "成績公布", "成績公告", "核發", "查調結果", "手冊", "修正", "人氣投票", "勘誤", "寄宿家庭", "教師"]

RETRY_WAITS = (10, 30, 60)  # 秒；逾時或 5xx 最多重試 3 次
MAX_DETAIL_FAILURES = 3  # 同一 pool 連續幾則內頁抓不到就先停，下次排程再補

SESSION = requests.Session()
_last_request: float | None = None


def polite_get(url: str, **kw) -> requests.Response:
    """所有請求都經過這裡：保證間隔（含失敗的請求）、逾時、重試。"""
    global _last_request
    for attempt in range(len(RETRY_WAITS) + 1):
        if _last_request is not None:
            wait = REQUEST_INTERVAL - (time.monotonic() - _last_request)
            if wait > 0:
                time.sleep(wait)
        try:
            r = SESSION.get(url, headers=HEADERS, timeout=30, **kw)
            r.raise_for_status()
            return r
        except (requests.Timeout, requests.HTTPError) as e:  # Timeout 含連線逾時與讀取逾時
            status = getattr(e.response, "status_code", None)
            if isinstance(e, requests.HTTPError) and not (status and status >= 500):
                raise
            if attempt == len(RETRY_WAITS):
                raise
            print(f"  … {type(e).__name__}，{RETRY_WAITS[attempt]} 秒後重試（{attempt + 1}/{len(RETRY_WAITS)}）：{url}", flush=True)
            time.sleep(RETRY_WAITS[attempt])
        finally:
            _last_request = time.monotonic()


def now_iso() -> str:
    return datetime.now(TZ).isoformat(timespec="seconds")


def guess_category(title: str) -> str | None:
    if any(k in title for k in EXCLUDE):
        return None
    for cat, kws in INCLUDE.items():
        if any(k in title for k in kws):
            return cat
    return None


def fetch_list(since: date, until: date, pool: int = 1) -> list[dict]:
    url = f"{BASE}index.php?pool_ID={pool}&target=0&sdate={since}&edate={until}&isHidden=1&goBack=1"
    r = polite_get(url)
    r.encoding = "utf-8"
    m = re.search(r"var data = '(.*?)';\s*\n", r.text)
    if not m:
        raise RuntimeError("列表頁格式改變：找不到 var data")
    items = json.loads(m.group(1).replace("\\'", "'"))
    for it in items:
        it["update"] = it.get("update", "").strip()
        it["title"] = html.unescape(it["title"]).strip()
        it["org"] = html.unescape(it.get("org") or "")
    return items


def decode_file_param(href: str) -> str | None:
    m = re.search(r"file=([^&]+)", href)
    if not m:
        return None
    try:
        return base64.b64decode(unquote(m.group(1))).decode("utf-8", "ignore")
    except Exception:
        return None


def attachment_type(path: str) -> str:
    ext = path.rsplit(".", 1)[-1].lower() if "." in path else ""
    if ext == "pdf":
        return "pdf"
    if ext in {"png", "jpg", "jpeg", "gif", "webp"}:
        return "image"
    if ext in {"doc", "docx", "odt", "xls", "xlsx", "ppt", "pptx"}:
        return "doc"
    return "other"


def pdf_text(data: bytes) -> tuple[str, str | None]:
    try:
        reader = PdfReader(io.BytesIO(data))
        text = "\n".join((p.extract_text() or "") for p in reader.pages[:20])
        return text.strip(), None
    except Exception as e:  # noqa: BLE001
        return "", f"PDF 文字擷取失敗：{e}"


def parse_detail(html: str, page_url: str) -> dict:
    soup = BeautifulSoup(html, "html.parser")
    for tag in soup(["script", "style"]):
        tag.decompose()
    lines = [ln for ln in soup.get_text("\n", strip=True).split("\n") if ln.strip()]

    # 版面：回到一般行政（可能重複）/ 標題 / 單位 / 承辦人 / 有效日期：A ~ B / 內文 ... 相關連結 ... 聯絡資訊 ... SHARE THIS
    # 以「有效日期」那一行定位：前兩行分別是標題、「單位 / 承辦人」。
    valid_from = valid_to = None
    title, publisher = "", None
    body_start = 0
    for i, ln in enumerate(lines):
        m = re.search(r"有效日期：\s*(\d{4}/\d{2}/\d{2})\s*~\s*(\d{4}/\d{2}/\d{2})", ln)
        if m:
            valid_from, valid_to = m.group(1).replace("/", "-"), m.group(2).replace("/", "-")
            body_start = i + 1
            if i >= 2:
                title = lines[i - 2]
                publisher = lines[i - 1].split("/")[0].strip() or None  # 只保留單位，不保留承辦人姓名
            break

    def index_of(label: str, default: int) -> int:
        try:
            return lines.index(label, body_start)
        except ValueError:
            return default

    end = index_of("SHARE THIS", len(lines))
    links_at = index_of("相關連結", end)
    contact_at = index_of("聯絡資訊", end)
    body = "\n".join(lines[body_start:min(links_at, contact_at)])
    contact = "\n".join(lines[contact_at + 1:end]) if contact_at < end else None

    attachments = []
    seen = set()
    for a in soup.find_all("a", href=True):
        href = a["href"]
        if "view.php?file=" not in href and not re.search(r"\.(pdf|png|jpe?g|docx?)$", href, re.I):
            continue
        url = urljoin(page_url, href)
        if url in seen:
            continue
        seen.add(url)
        path = decode_file_param(href) or href
        attachments.append({"type": attachment_type(path), "url": url, "name": a.get_text(strip=True) or None, "parsed": False})

    images = []
    for img in soup.find_all("img", src=True):
        src = img["src"]
        full = urljoin(page_url, src)
        if full.startswith(BASE + "img/"):  # 網站版型圖片（logo、分享按鈕）
            continue
        images.append(full)
    for src in images:
        attachments.append({"type": "image", "url": src, "name": "內文圖片", "parsed": False})

    return {
        "title": title,
        "publisher": publisher,
        "valid_from": valid_from,
        "valid_to": valid_to,
        "body": body,
        "contact": contact,
        "attachments": attachments,
    }


def download_attachments(item_id: int, attachments: list[dict]) -> tuple[list[dict], list[str]]:
    """下載 PDF 與圖片（存 cache，不 commit）；PDF 先用 pypdf 擷取文字。"""
    texts, issues = [], []
    CACHE_DIR.mkdir(parents=True, exist_ok=True)
    for i, att in enumerate(attachments):
        if att["type"] not in {"pdf", "image"}:
            continue
        try:
            r = polite_get(att["url"], stream=True)
            data = r.raw.read(MAX_ATTACHMENT_BYTES + 1, decode_content=True)
            if len(data) > MAX_ATTACHMENT_BYTES:
                issues.append(f"附件過大未下載：{att['name']}")
                continue
            ext = "pdf" if att["type"] == "pdf" else (r.headers.get("content-type", "image/png").split("/")[-1].split(";")[0] or "png")
            local = CACHE_DIR / f"{item_id}_{i}.{ext}"
            local.write_bytes(data)
            att["local_path"] = str(local.relative_to(ROOT)).replace("\\", "/")
            att["mime"] = r.headers.get("content-type", "").split(";")[0]
            if att["type"] == "pdf":
                text, err = pdf_text(data)
                if err:
                    issues.append(f"{att['name']}：{err}")
                if text:
                    texts.append(f"【附件：{att['name']}】\n{text}")
                else:
                    issues.append(f"{att['name']}：PDF 無可擷取文字（可能是掃描圖片，交給 AI 讀取）")
        except Exception as e:  # noqa: BLE001
            issues.append(f"附件下載失敗：{att['name']}（{e}）")
    return texts, issues


def repair(since: date, until: date) -> None:
    """舊版 parse_detail 把標題錯位成「回到一般行政」；用列表資料修正，不重抓內頁。"""
    by_id = {f"{SOURCE_CODE}-{it['ID']}": it for it in fetch_list(since, until)}
    for p in sorted(RAW_DIR.glob("*.json")):
        rec = json.loads(p.read_text(encoding="utf-8"))
        it = by_id.get(rec["id"])
        if not it:
            print(f"  ? {rec['id']} 不在列表範圍內，略過")
            continue
        rec["title"] = it["title"]
        rec["source"]["publisher"] = it.get("org") or None
        kept = []
        for att in rec["attachments"]:
            if att["url"].startswith(BASE + "img/"):
                lp = att.get("local_path")
                if lp and (ROOT / lp).exists():
                    (ROOT / lp).unlink()
                continue
            kept.append(att)
        rec["attachments"] = kept
        body_and_att = rec["raw_text"].split("\n\n", 1)[1] if "\n\n" in rec["raw_text"] else rec["body"]
        rec["raw_text"] = f"{rec['title']}\n\n{body_and_att}"
        rec["content_hash"] = hashlib.sha256(rec["raw_text"].encode("utf-8")).hexdigest()[:16]
        p.write_text(json.dumps(rec, ensure_ascii=False, indent=2), encoding="utf-8")
        print(f"  ✓ 修正 {rec['id']} {rec['title'][:40]}（附件 {len(kept)}）")


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--since", default=str(date.today() - timedelta(days=120)))
    ap.add_argument("--until", default=str(date.today()))
    ap.add_argument("--limit", type=int, default=25)
    ap.add_argument("--pool", type=int, default=1, help="公告分類：1=一般行政，5100=資訊工程學系")
    ap.add_argument("--refresh", action="store_true", help="已存在的公告也重新擷取（用於偵測更新）")
    ap.add_argument("--repair", action="store_true", help="修正舊版擷取的標題／單位／版型圖片（只重抓列表 1 次）")
    args = ap.parse_args()
    if args.repair:
        repair(date.fromisoformat(args.since), date.fromisoformat(args.until))
        return

    scrape_pool(args.pool, args.since, args.until, args.limit, args.refresh)


def scrape_pool(pool: int, since: str, until: str, limit: int, refresh: bool = False) -> list[dict]:
    """抓一個 pool 的列表與其中的機會公告，回傳列表（給 build_units.py 沿用）。列表抓不到時丟出例外。"""
    RAW_DIR.mkdir(parents=True, exist_ok=True)
    items = fetch_list(date.fromisoformat(since), date.fromisoformat(until), pool)
    print(f"列表共 {len(items)} 則（{since} ~ {until}）")

    lo, hi = since.replace("-", "/"), until.replace("-", "/")
    in_range = [it for it in items if lo <= it["update"][:10] <= hi]
    print(f"其中發布日期在範圍內 {len(in_range)} 則（其餘為置頂的舊公告，不處理）")
    picked = []
    for it in in_range:
        cat = guess_category(it["title"])
        if cat:
            picked.append((it, cat))
    print(f"標題符合機會類別：{len(picked)} 則，本次最多處理 {limit} 則")

    done = failures = 0
    for it, cat in picked:
        if failures >= MAX_DETAIL_FAILURES:
            print(f"::warning title=內頁擷取失敗::pool {pool} 連續 {failures} 則內頁抓不到，其餘下次再試")
            break
        if done >= limit:
            break
        out = RAW_DIR / f"{SOURCE_CODE}-{it['ID']}.json"
        if out.exists() and not refresh:
            print(f"  略過（已擷取）：{it['ID']}")
            continue
        page_url = f"{BASE}index.php?msg_ID={it['ID']}&pool_ID={pool}&isHidden=1&goBack=1"
        try:
            r = polite_get(page_url)
            r.encoding = "utf-8"
            d = parse_detail(r.text, page_url)
        except Exception as e:  # noqa: BLE001
            print(f"  ✗ {it['ID']} 擷取失敗：{e}")
            failures += 1
            continue
        failures = 0
        att_texts, issues = download_attachments(it["ID"], d["attachments"])
        raw_text = "\n\n".join([d["title"], d["body"], *att_texts]).strip()
        record = {
            "id": f"{SOURCE_CODE}-{it['ID']}",
            "source": {
                "url": page_url,
                "site": SITE_NAMES.get(pool, f"大葉大學校園公告（pool {pool}）"),
                "publisher": d["publisher"] or it.get("org"),
                "published_at": it["update"].replace("/", "-") or None,
                "fetched_at": now_iso(),
            },
            "list_title": it["title"],
            "guessed_category": cat,
            "title": d["title"] or it["title"],
            "valid_from": d["valid_from"],
            "valid_to": d["valid_to"],
            "body": d["body"],
            "contact": d["contact"],
            "attachments": d["attachments"],
            "raw_text": raw_text,
            "content_hash": hashlib.sha256(raw_text.encode("utf-8")).hexdigest()[:16],
            "scrape_issues": issues,
        }
        if out.exists():
            old = json.loads(out.read_text(encoding="utf-8"))
            record["previous_hash"] = old.get("content_hash")
        out.write_text(json.dumps(record, ensure_ascii=False, indent=2), encoding="utf-8")
        done += 1
        flag = "（內容有變動）" if record.get("previous_hash") not in (None, record["content_hash"]) else ""
        print(f"  ✓ {record['id']} [{cat}] {record['title'][:40]} 附件 {len(d['attachments'])} {flag}")
    print(f"完成：新擷取 {done} 則 → {RAW_DIR}")
    return items


if __name__ == "__main__":
    main()
