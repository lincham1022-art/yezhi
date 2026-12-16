# DEVELOPMENT.md — 葉知 開發進度

> 負責人：Claude Code。Codex 可以在「變更請求」「Codex 進度」兩區**新增**內容，其他區請勿修改。
> 需求以 CLAUDE.md 為準，介面以 API_CONTRACT.md 為準。三份文件衝突時，寫在「待使用者決定」。

最後更新：2026-12-16 晚（Claude Code）

---

## 1. 架構

```
D:\Programer\APP_Games
├── CLAUDE.md            需求（使用者）
├── API_CONTRACT.md      資料格式、函式介面、檔案負責人（Claude Code）
├── DEVELOPMENT.md       本文件
├── AGENTS.md            Codex 入口說明
├── .env.example         開發用 API key 範本（真正的 .env 不 commit）
├── design/              Codex 舊版畫面參考 v0.1（不納入 git、不屬正式專案）
├── pipeline/            Python：擷取 → 去重／偵測更新 → AI 解析 → 輸出 JSON（Claude Code）
├── feed/                發布用靜態 JSON（GitHub Pages 來源）（Claude Code）
└── mobile/              Expo App（SDK 58、React Native 0.88、TypeScript、Expo Router）
    ├── app.json / package.json / tsconfig.json   共用設定（Claude Code）
    ├── assets/          App icon 等（ui/ 子資料夾給 Codex）
    └── src/
        ├── app/         路由（_layout.tsx 為 Claude Code，其餘 Codex）
        ├── screens/     頁面（Codex）
        ├── components/  元件（Codex）
        ├── theme/       主題、深色模式（Codex）
        ├── core/        核心邏輯（Claude Code）：types、data、storage、matching、ai、notifications
        ├── mock/        模擬資料（Claude Code）
        └── dev/         功能驗證用測試畫面（Claude Code）
```

資料流：公開公告 →（Python 擷取，請求間隔 ≥ 2 秒）→ AI 解析成 `Announcement` JSON →
`feed/announcements.json` → App 下載（失敗時用內建版本）→ 本機媒合 → 推薦與原因。

本機儲存：AsyncStorage（公告快取、個人資料、收藏、設定）；expo-secure-store（使用者 API key）。

---

## 2. 開發優先順序與進度

狀態：⬜ 未開始　🟡 進行中　✅ 完成　⏸ 等待使用者

| # | 項目 | 負責 | 狀態 | 備註 |
|---|---|---|---|---|
| 0 | 環境、Expo 專案、API_CONTRACT、mock、DEVELOPMENT | Claude | ✅ | 12/16 |
| 1 | AI 公告解析：JSON 格式 + Prompt + Python 腳本，跑 10–20 則**真實公告** | Claude | ✅ | 30 則真實公告已解析，App 內建 29 則（去重後） |
| 2 | 本機個人資料（敏感／非敏感）儲存 | Claude | ✅ | 讀寫、Demo 人物、一鍵清除 |
| 3 | 媒合引擎 + 推薦原因 + 倒數 | Claude | ✅ | 規則見 API_CONTRACT §4；已用模擬資料驗證 |
| 4 | 首頁、公告詳情、個人中心畫面串接 | Codex | ⬜ | `@/core` 唯讀函式與 hooks 已可用 |
| 5 | 收藏與截止倒數 | Claude + Codex | 🟡 | 核心已完成（toggleSaved、getSaved、getCountdown），待畫面 |
| 6 | 自帶 AI：需求分析 → 篩選條件 | Claude | ⬜ | Gemini，key 存 SecureStore |
| 7 | 靜態 JSON 發布與 App 下載更新 | Claude | ⏸ | 使用者決定：主線完成後再做；目前用 App 內建資料 |
| 8 | 背景更新與本機通知 | Claude | ⬜ | Expo Go 可測本機通知（不支援遠端推播） |
| 9 | EAS Build 打包 APK | Claude + 使用者 | ⬜ | **12/18 中午前**；需使用者登入 Expo 帳號 |
| 10 | 自動化爬蟲、多家 AI、本機 LLM | — | 規劃中 | 簡報標示「規劃中」 |

Demo 主線（最優先穩定）：設定條件（資工系大三、想讀研究所、對 AI 有興趣）→ 首頁推薦 →
公告詳情（AI 摘要、資格比對、推薦原因）→ 截止倒數。

---

## 3. 已完成

### 2026-12-16
- 環境檢查：Node 24.12、npm 11.6、git 2.56、Python 3.12（指令要用 `py`，`python` 是 Windows 商店的空殼）。
- 建立 `mobile/`：`create-expo-app --template blank-typescript`（SDK 58），改用 Expo Router（`src/app/`）。
- 已安裝：expo-router、expo-secure-store、@react-native-async-storage/async-storage、expo-notifications 等。
- `npx tsc --noEmit` 通過；`npx expo export --platform android` 打包 JS 成功；`expo-doctor` 20/20 通過。
  （以上只驗證能編譯，**尚未在手機上實際開啟**。）
- 共用型別 `mobile/src/core/types/index.ts`、`API_CONTRACT.md`。
- 模擬資料：`mobile/src/mock/announcements.mock.json`（8 則，全部 `is_mock: true`、標題 `[模擬]`）、
  `mobile/src/mock/demo.mock.ts`（Demo 人物）。
- 暫時測試畫面 `mobile/src/app/index.tsx`（Codex 可直接取代）。

### 2026-12-16 晚
- `@/core` 唯讀層：公告讀取、推薦、近期截止、重要異動、搜尋、收藏、個人資料讀寫、一鍵清除、hooks。
- 媒合引擎 `core/matching.ts`、倒數 `core/countdown.ts`、中文名稱 `core/labels.ts`。
- 驗證：以 Demo 人物跑 8 則模擬公告，倒數天數／小時與手算一致；資格判定（符合、可能符合、
  資料不足、不符合、已截止、無截止日）皆有案例覆蓋。tsc、Android JS 打包通過。**尚未在手機上實測。**
- 移除 `demo.mock.ts` 中手寫的 `MOCK_MATCHES`（改由引擎即時計算，避免兩邊不一致）。
- 建立 `pipeline/inputs/manual/`：使用者提供的海報、PDF 放這裡（說明見該資料夾 README）。
- 公告擷取 `pipeline/scrape_dyu.py`：大葉校園公告（一般行政）列表資料內嵌在頁面 JSON 中，用 requests 即可，
  不需要 Selenium。請求間隔 3 秒。2026-08-01～12-16 列表 445 則，標題篩出機會類 39 則，已擷取 25 則
  （含 PDF／圖片附件，PDF 先用 pypdf 擷取文字）→ `pipeline/data/raw/`。
- AI 解析 `pipeline/parse_ai.py` + Prompt `pipeline/prompts/parse_announcement.md`：Gemini 結構化輸出
  （JSON schema）、附件 PDF／圖片直接送 AI 讀取、程式驗證日期／年級／成績、錯誤寫入 `data/parse_log.jsonl`。
  **尚未實際呼叫 Gemini（沒有 key），因此還沒有任何真實解析結果。**
- 發布組合 `pipeline/build_feed.py`：去除重複標題、偵測內容變動（revision、changes）、產生人工檢查表 `data/review.md`，
  同時寫入 `feed/announcements.json` 與 App 內建資料。
- 驗證：用「手寫的假 AI 輸出」跑一次轉換（只在暫存資料夾，不進正式資料），輸出可通過 App 的 TypeScript 型別檢查。

---

### 2026-12-16 夜
- 擷取補齊：一般行政公告的機會類公告全部擷取；新增資訊工程學系公告（bulletin `pool_ID=5100`）。
- 使用者提供的競賽辦法 PDF 與校園公告 msg_ID=900703 的附件**完全相同**（SHA-256 一致），改用擷取的公告（有正式來源網址），PDF 不重複收錄。
- Gemini 實際解析：模型 `gemini-3.5-flash-lite`（`gemini-3.8-flash` 當晚多次 503／504，改為備援 `gemini-3.6-flash`）。
  加入重試、退避、逾時與備援模型。共 1 則最後仍失敗、保留前一版結果（dyu-bulletin-32666，已截止）。
- 人工抽查發現並修正：
  1. AI 自行加入原文沒有的身分（清寒優秀獎學金多了「新住民子女」）→ Prompt 規定只能填原文列出的項目。
  2. 「經濟條件或特殊身分擇一」無法表達 → Eligibility 新增 `economic_or_identity`，媒合引擎合併比對（已測試）。
  3. 多管道公告（SITCON：偏鄉票／經濟補助）被當成所有人都要經濟弱勢 → Prompt 規定只填共同條件。
  4. 列表含置頂的舊公告（2023–2024 新生獎助學金，網頁有效日期到 2027）→ build_feed 只收 8/1 之後發布的公告。
- 媒合驗證（真實資料 + Demo 人物，基準 12/16 21:00）：首頁出現 3 則未截止機會，本競賽排第一
  （「你符合：對 AI 有興趣、免面試（另有 3 項需自行確認）」）；生活助學金、族語認證補助正確判定為不符合；24 則已截止。
- 依 Codex 變更請求加入 ESLint（`npm run lint` 通過），修正 `core/hooks.ts` 兩個 React hooks 規則問題。
- 新增 `docs/TESTING_EXPO_GO.md`（手機測試步驟）、`pipeline/stats.py`（可重現的統計）。

## 3.5 簡報用統計數字

由 `pipeline/stats.py` 產生（`pipeline/data/stats.json`），範圍 **2026-08-01 ～ 2026-12-16**，基準時間 2026-12-16 21:00：

| 來源 | 範圍內發布 | 標題符合機會關鍵字 | AI 確認為申請型機會 | 截至 12/16 仍開放 |
|---|---|---|---|---|
| 校園公告（一般行政） | 229 則 | 27 則 | 27 則 | 1 則（第二階段生活助學金，至 12/24） |
| 資訊工程學系最新消息 | 17 則 | 3 則 | 3 則 | 2 則（本競賽 12/18、SITCON 2027 申請至 2027/2/5） |
| **合計** | **246 則** | **30 則** | **30 則** | **3 則** |

- 簡報可用的說法：「4 個半月內，光是學校兩個公告欄就有 246 則公告，其中 30 則是獎助學金、競賽、實習等機會，
  分散在一般行政與系所公告中；到 12/16 為止 27 則已經截止，只剩 3 則還能申請。」
- **更正**：先前回報的「445 則公告、39 則機會」是公告列表的總數，包含置頂的舊公告（最早到 2013 年），不是 8/1 之後發布的數量，**簡報請用上表**。
- 「仍開放」以 AI 解析的截止時間判斷（每則都有原文對照，見 `pipeline/data/review.md`），尚未逐則人工確認。
- 機會判定為標題關鍵字 + AI 判斷；關鍵字沒抓到的機會不在統計內（例如標題沒有「獎」「競賽」等字）。

## 4. 下一步（Claude Code）

1. 使用者實機測試（`docs/TESTING_EXPO_GO.md`），回報問題。
2. 使用者人工檢查 `pipeline/data/review.md`（至少 3 則開放中的公告）。
   參考舊專案：大葉公告網址格式 `https://bulletin.dyu.edu.tw/index.php?msg_ID=<ID>`；
   舊專案的 `announcements.json` 內文是人工／程式產生的摘要，**不當作真實資料使用**。
2. 自帶 AI → 通知 → EAS 打包 → 發布（主線完成後）。

---

## 5. 已知問題

- `app.json` 的 Android 套件名稱暫定 `com.yezhi.campus`，App 名稱暫定「葉知」；正式命名後再改（打包後不宜再改套件名稱）。
- App icon、啟動畫面目前是 Expo 預設圖。
- 表單的學院／科系選項目前由公告資料整理而來，尚未有大葉完整系所清單。
- 真實機會多數已截止（30 則中 27 則），Demo 首頁的真實公告只有 3 則；模擬公告仍混在資料中補足畫面（有「模擬」標示）。
- 學務處「獎助學金專區」（sa.dyu.edu.tw/scholb，資料為 `onLineTools/json/scholb.json`）是**常設辦法連結**
  （急難救助、學雜費減免、校內外獎助學金辦法 PDF、就學貸款），沒有申請期限，目前未收錄；
  可作為「長期可申請」類別的延伸功能（需逐份解析辦法 PDF）。
- 資工系網站（csie.dyu.edu.tw）的最新消息來自校園公告系統 `pool_ID=5100`，已納入擷取。
- 原文有矛盾時 AI 不一定會指出：本競賽辦法寫總獎金預算 90,000 元、合計最高 86,000 元、預算上限 84,000 元三種數字。
- 少數海報類公告（SITCON）原文表情符號在學校網站上變成「?」，屬來源問題。
- Word 附件（.doc/.docx）目前不解析，只保留連結。
- 列表有同名重複公告（例：84246 與 84747 族語電競賽），build_feed 會只保留較新的一則。
- git：Claude Code 只 commit 自己負責的路徑；Codex 的檔案請 Codex 自行 commit（或告知使用者）。

---

## 6. 待使用者決定

- [ ] Expo 帳號（EAS Build 打包 APK 需要，免費）。

已決定（12/16）：
- AI 解析用 Gemini 免費版；使用者自行申請 key 放進 `.env`。
- 真實公告兩種來源都做：Claude Code 擷取學校公開頁面的獎學金、競賽公告；使用者另外提供海報／PDF
  （含本競賽辦法 PDF）放在 `pipeline/inputs/manual/`。
- GitHub Pages 先不做，App 先用內建資料，主線完成後再發布。
- Android 套件名稱 `com.yezhi.campus` 確定。

---

## 7. 變更請求（Codex → Claude Code）

格式：`- [日期] [狀態：待處理／已處理／不採用] 需求說明（原因）`

- [2026-12-16] [狀態：已處理] 請補 Expo SDK 58 相容的 ESLint 開發依賴與設定。現有 `npx expo lint` 會嘗試自動安裝，Codex 未修改共用設定。
  → Claude：已加入 eslint 9 + eslint-config-expo 58、`eslint.config.js`、`npm run lint`。ESLint 10 與 eslint-plugin-react 不相容，固定用 9。
    安裝時需 `--legacy-peer-deps`（既有的 react-dom 19.3.1 與 react 19.3.0 peer 衝突，只影響 web，與 Android 無關）。
- [2026-12-16] [狀態：已處理] API_CONTRACT §5.9 可更新示範入口為「個人中心 → 載入模擬人物 → 回首頁看推薦」。原驗證頁已由分頁路由取代。

（目前無）

---

## 8. Codex 進度

格式：`- [日期] 完成的畫面／元件，已知問題`

- [2026-12-16] 首頁移除插圖，改為符合數與 14 天內截止數、底線分段切換。首頁／探索／追蹤共用細分隔清單，倒數 7 天內橘色，金額取 benefit.amount_twd 並保留每月單位。探索用橫捲分類與開關。深淺色改為灰階為主。
- [2026-12-16] tsc、暫存 ESLint、Android Expo export 通過。以 Yoga 及估算字寬檢查 320／360／390／430 dp、字體 1／1.3／1.6／2 倍，128 組公告列未見文字與書籤重疊。大字標題可佔兩行。實機字型、每屏可見筆數及橫捲手勢仍待確認。

- [2026-12-16] Codex（OpenAI）完成 Expo Router 四分頁、公告詳情與深淺色主題。依 §5 使用 @/core 和內建 8 則模擬公告。首頁提供推薦、14 天內截止及未讀異動，詳情提供資格、推薦原因、解析警示、原文與來源。模擬網址僅供展示。
- [2026-12-16] 個人中心提供一般／敏感條件分區編輯、確認載入模擬人物與清除資料。追蹤提供收藏倒數，探索支援搜尋、分類和隱藏已截止。自帶 AI 尚未開放，未收取 key 或送出資料。
- [2026-12-16] mobile 下 npx tsc --noEmit、Android Expo export 及暫存 ESLint（TypeScript parser、Hooks 與基本規則，15 個檔案）通過。Expo lint 自動設定因權限失敗。待 Expo Go 實機驗證鍵盤、深色模式、收藏重啟、清除資料與導覽。

（目前無）

---

## 9. AI 工具使用紀錄（簡報需要）

| 工具 | 用途 |
|---|---|
| Claude Code（Anthropic，Claude Opus 5.5） | 核心程式、資料處理、爬蟲與 AI 解析腳本、媒合引擎、文件 |
| Codex（OpenAI） | UI/UX 設計、畫面與元件 |
| （待定）Gemini API | 公告文字、海報、PDF 解析成結構化 JSON；自帶 AI 需求分析 |
