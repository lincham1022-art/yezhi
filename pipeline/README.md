# pipeline — 公告擷取與 AI 解析（Python）

負責人：Claude Code。只處理學校**公開**公告，不含任何使用者個人資料。

## 流程

```
scrape_dyu.py   擷取大葉大學公開公告（請求間隔 3 秒）→ data/raw/*.json（附件存 cache/，不 commit）
scrape_all.py    Actions 用：單一程序依序抓完所有 pool，失敗保護（見下）
inputs/manual/  使用者提供的海報、PDF（說明見該資料夾 README）
parse_ai.py     Gemini 解析 → data/parsed/*.json；成功／失敗紀錄 → data/parse_log.jsonl
build_feed.py   組合 → feed/announcements.json、mobile/src/core/data/bundled-feed.json、data/review.md（人工檢查表）
build_units.py   追蹤單位與單位公告時間軸（只存標題／日期／連結）→ feed/units.json、mobile/src/core/data/bundled-units.json
```

Prompt：`prompts/parse_announcement.md`（競賽繳件需要附上）。

## 第一次使用（Windows）

1. 建立虛擬環境並安裝套件（只需一次）：

   ```powershell
   cd D:\Programer\APP_Games\pipeline
   py -m venv .venv
   .venv\Scripts\python -m pip install -r requirements.txt
   ```

2. 申請 Gemini API key（Google AI Studio），把專案根目錄的 `.env.example` 複製成 `.env`，填入：

   ```
   GEMINI_API_KEY=你的key
   ```

   `.env` 已在 `.gitignore`，不會被 commit。可選：`GEMINI_MODEL`（預設 `gemini-3.8-flash`）。

## 每次更新資料

```powershell
.venv\Scripts\python scrape_all.py --since 2026-08-01        # 所有 pool；單抓一個用 scrape_dyu.py --pool N
.venv\Scripts\python parse_ai.py
.venv\Scripts\python build_feed.py
.venv\Scripts\python build_units.py --since 2026-08-01 --lists cache/lists.json   # 沿用剛抓的列表
```

- 連線／讀取逾時與 5xx 重試 3 次（等 10、30、60 秒）；單一 pool 仍失敗就沿用上一版的單位與貼文；失敗超過三分之一或連續 5 個失敗則整次失敗、不發布。測試：`.venv\Scripts\python -m unittest test_scrape`（不連網）。
- `parse_ai.py --dry-run`：只列出待解析項目，不呼叫 API。
- `parse_ai.py --only <id>`：只解析一則；`--force` 強制重新解析。
- 解析後請打開 `data/review.md` 人工對照原文，有誤的寫在 DEVELOPMENT.md「已知問題」。

## 注意

- Gemini 免費方案的輸入可能被 Google 用於改進產品；這裡只送公開公告，可接受。
- AI 輸出會經過程式驗證（日期格式、年級範圍、成績範圍），問題會寫進 `ai.issues`，App 會顯示「AI 解析可能有誤」。
- 承辦人姓名不放進 `publisher`；聯絡資訊保留原文（學校公開的承辦窗口），供學生詢問。
