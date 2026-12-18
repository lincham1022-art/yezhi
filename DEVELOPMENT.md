# DEVELOPMENT.md — 葉知 開發進度

> 負責人：Claude Code。Codex 可以在「變更請求」「Codex 進度」兩區**新增**內容，其他區請勿修改。
> 需求以 CLAUDE.md 為準，介面以 API_CONTRACT.md 為準。三份文件衝突時，寫在「待使用者決定」。

最後更新：2026-12-18（Claude Code）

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

**12/18 功能凍結時的完成程度**（用語：✅ 已完成＝程式寫好且通過電腦上的測試；📱 已實機驗證＝使用者在手機上確認過；⚠️ 未實機驗證；📝 規劃中＝沒做）

| # | 項目 | 已完成 | 實機狀態 | 說明 |
|---|---|---|---|---|
| 0 | 環境、Expo 專案、API_CONTRACT | ✅ | 📱 Expo Go 可開啟（12/16 使用者回報） | |
| 1 | AI 公告解析（Python＋Gemini＋證據檢查） | ✅ | — | 32 則真實公告（0 則模擬）；解析結果未全數人工審核，開放中的 3 則待使用者檢查 `review.md` |
| 2 | 本機個人資料（敏感／非敏感）、一鍵清除、示範條件 | ✅ | ⚠️ 未驗證最新版 | 示範條件是示範資料，不是真人 |
| 3 | 媒合引擎、推薦原因、倒數 | ✅ | ⚠️ 未驗證最新版 | 未設定條件時顯示「資料不足」（12/18 修正） |
| 4 | 首頁、公告詳情、個人中心 | ✅ | ⚠️ 未驗證最新版 | Demo 主線畫面；用的是真實公告，約 3 則開放中 |
| 5 | 收藏、截止倒數、申請進度 | ✅ | ⚠️ 未驗證 | |
| 6 | 自帶 AI：需求分析 | ✅ | ⚠️ 手機上曾失敗（503／網路連線失敗） | 12/18 已加自動重試與備用模型，電腦上用真實 key 測試成功，**修正後尚未在手機重測** |
| 6b | 問 AI：這則公告適合我嗎？ | ✅ | ⚠️ 未驗證 | 隱私白名單已用測試驗證（敏感值不會出現在送出內容）；用真實 key 測試過 |
| 7 | 靜態 JSON 發布、App 下載更新、GitHub Actions 每 6 小時更新 | ✅ | ⚠️ App 內下載更新未在手機驗證 | Pages 與 Actions 已實際運作（使用者操作成功） |
| 8 | 本機通知（截止提醒、單位新公告） | ✅ | ⚠️ 未驗證 | 手機是否真的收到通知**未確認**；Expo Go 不支援推播（本功能只用本機通知） |
| 8b | 追蹤單位與動態牆（8 個單位、156 則貼文） | ✅ | ⚠️ 未驗證 | |
| 9 | EAS Build 打包 APK | ✅ | 📱 舊版 APK（d95e364）已安裝 | **最終版 APK 尚未打包**，舊版不含 7、8、8b、6b 與 12/18 的修正 |
| 10 | 全自動爬蟲（不經 GitHub Actions 手動維護來源）、多家 AI、本機 LLM、背景自動檢查更新 | 📝 規劃中 | — | 簡報標示「規劃中」；目前更新只在 App 開啟時檢查 |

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

### 2026-12-18（下午）AI 呼叫穩定性修正（手機實測 503／網路連線失敗）
- 原因：實測模型穩定度（同一開發 key、同一請求、各連打 6 次）：`gemini-3.5-flash-lite` 6/6 成功（1–3 秒）；`gemini-3.8-flash` 6/6 成功（4–6 秒）；
  `gemini-3.5-flash` 1 次 503 後連續 5 次 30 秒逾時；`gemini-3.6-flash` 1 次成功後連續 5 次逾時。使用者設定的 `gemini-3.5-flash` 正是不穩的那個。
  （App 原本逾時就是 30 秒，所以「網路連線失敗」是網路中斷，不是逾時；逾時訊息原本與網路失敗不同，現在文字更明確。）
- 修正（`core/ai-gemini.ts`，兩個 AI 功能共用）：429／500／502／503／504／逾時／網路失敗 → 重試 2 次（2、4 秒）→ 自動改用備用模型 `gemini-3.5-flash-lite`；
  401／403／400 不重試，提示更換 key；`onProgress` 回報「AI 忙碌中，重試中…」給畫面。預設模型維持 `gemini-3.5-flash-lite`（理由見上，最穩且最快）。
- 測試：重試／備用／錯誤分類 17 項、既有 AI 測試、真實 key 呼叫（需求分析 3.3 秒成功）全部通過。畫面顯示 `onProgress` 訊息需 Codex 接（寫在 §5.6）。

### 2026-12-18（下午）問 AI：這則公告適合我嗎？
- 核心完成（`core/advice.ts`、`core/advice-gemini.ts`；契約 API_CONTRACT §5.6.1），**畫面（按鈕、預覽確認、結果）待 Codex**。
- 隱私：只送公告公開內容（標題、類別、摘要、重點、截止、獎金、公告要求、公告的申請條件）＋使用者的興趣、目標、偏好。
  不讀 SensitiveProfile，也不送本機資格比對結果；興趣／目標含疑似敏感字詞時擋下；沒填需求時擋下並引導。送出前必須顯示 `previewAdvicePayload`。
- 回答（適合度、與目標的關聯、要準備的文件與步驟、截止提醒）為結構化輸出；「資格以本機比對與原始公告為準」是固定文字，不由 AI 產生。
  Prompt 規定：文件、步驟只能整理公告寫明的、不要猜、不要判斷資格。
- 回答存本機，同一則不重複呼叫；公告內容或興趣／目標／偏好改了 → `stale`（只改敏感欄位不算，因為本來就沒送出）；不會自動重問。
- 測試（模擬網路，30 項）：實際送出的 prompt 不含任何敏感值（成績、低收、原住民、姓名、學號）與資格比對結果；快取、過期、擋下、401／429／503／格式錯誤、清除資料。
- **真實開發 key 測試（本競賽公告 900703、示範條件）**：1.2 秒；適合度「適合」，理由「競賽主題符合 AI 與程式設計興趣，且不需要面試」，
  與目標「競賽成果可以當研究所推甄的作品」，文件 3 項、步驟 2 項、截止「115年12月18日（星期五）23:00 止」，皆與公告相符。
- 限制：只測了一則公告；AI 可能整理出不完整的文件清單，所以畫面要附原始公告連結與固定提醒。

### 2026-12-18
- **移除模擬公告**：`announcements.ts` 不再載入模擬資料、刪除 `mobile/src/mock/announcements.mock.json`、移除 `INCLUDE_MOCK_DEFAULT`。
  App 內建資料只剩真實公告（32 則）。`is_mock` 欄位保留為格式相容（恆為 false）。
- **「載入模擬人物」改名「載入示範條件」**（`Profile.tsx`，使用者明確要求，是 Codex 負責的檔案，Claude 只改文字）：
  畫面說明「這是示範用的條件，不是真人資料」，確認視窗也重複說明；示範條件本身（`MOCK_PROFILE`）保留，錄 demo 用。
  清除資料的提示拿掉「內建模擬公告仍會顯示」。`Home.tsx` 的空狀態文字依「有沒有設定條件」顯示不同引導。
- 沒有模擬資料時的畫面檢查（以核心函式驗證實際資料量，尚未實機看版面）：
  - 未設定條件：為你推薦 5 則（3 則可能符合、2 則資料未填）、14 天內截止 2 則、探索 32 則。
  - 載入示範條件：為你推薦 3 則（本競賽 50 分、SITCON 40、原住民族文化事業基金會說明會 40）、14 天內截止 1 則（本競賽）。
  - 動態牆未追蹤任何單位 = 0 則，顯示既有的「追蹤處室或系所後…」空狀態文字。
  - 首頁、探索、動態牆原本都已有空狀態文字，版面是否合理要在手機上看。
- **已修正（同日）推薦原因誤導**：未設定條件時原本顯示「符合申請資格（另有 N 項需自行確認）」，容易被誤解成「你符合」。
  現在：沒填任何資格條件（學院、科系、學制、年級、成績、經濟、身分皆空；興趣／目標不算）→ `verdict = unknown`（畫面顯示「資料不足」）、
  原因「尚未設定條件，無法判斷是否符合」、分數 20；首頁最上方加一行可點擊提示「設定你的條件，才能看到適合你的機會」進個人中心。
  已設定部分條件時維持「另有 N 項需自行確認」。測試：未設定（5 則全為資料不足）、只填興趣目標（仍資料不足）、只填科系（可能符合＋另有 3 項需自行確認）、示範條件（3 則，與修正前相同）。
  改動：`core/matching.ts`、`core/index.ts`、`screens/Home.tsx`（Codex 檔案，只加提示列，沒改版面）。

### 2026-12-17 夜
- **EAS Build 設定**：`mobile/eas.json` 的 `preview` profile（`distribution: internal`、`buildType: apk`）。`expo-doctor` 19/20 通過，
  唯一未過是 3 個套件小版本落後（expo 58.1.3→58.1.4、expo-notifications、expo-router），不影響打包，打包後再決定要不要升級。
  Android 通知權限 `POST_NOTIFICATIONS` 已加入 `app.json`。**尚未打包**：需要使用者登入 Expo 帳號（`npx eas-cli login` → `npx eas-cli init` → `npx eas-cli build -p android --profile preview --no-wait`）。
- **EAS 第一次打包失敗（Install dependencies）**：`npm ci` 報 package.json 與 package-lock.json 不同步。原因：先前用 `--legacy-peer-deps` 裝 ESLint，
  鎖定檔沒有 peer 套件，而雲端 `npm ci` 會檢查 peer。修正：`package.json` 加 `overrides: { "react-dom": "19.3.0" }`（expo-router 的 web 相依套件要求 react-dom，
  與 react 19.3.0 版本衝突；App 在 Android 不使用 react-dom，只是對齊版本讓 npm 能解析），用不加旗標的方式重新產生完整 `package-lock.json`。
  驗證：乾淨資料夾 `npm ci --include=dev` 通過（有無 `legacy-peer-deps` 設定都通過）、`tsc`、`expo lint`、`expo export --platform android` 全部通過。
  `mobile/app.json` 多了 `eas init` 寫入的 `extra.eas.projectId`（正常）。
- **待辦 #7 公告資料更新**（`core/update.ts`、`.github/workflows/update-feed.yml`、`docs/PUBLISH_GITHUB_PAGES.md`）：
  - `refreshFeed()`：App 啟動時背景下載 `announcements.json`、`units.json`（網址 = `app.json` 的 `extra.feedBaseUrl`），15 秒逾時；格式驗證失敗、網路失敗、404、資料比目前舊 → 一律沿用目前資料；成功 → 存本機快取（只在比內建資料新時使用，安裝新版 App 時內建資料較新就用內建）。
  - 下載後比對新公告（以 `content_hash` 判斷新增與變動），追蹤單位且開了通知的新貼文發本機通知；沒追蹤或沒開通知的單位不發。
  - 模擬測試 13 項全過（失敗沿用內建、格式錯誤忽略、成功套用、通知內容、重複下載不重複通知、舊資料不覆蓋、未設定網址不連網、請求網址不含個人資料）。
  - GitHub Actions：每 6 小時擷取（pool 1 + 4 個系所，內建 3 秒間隔）→ 只解析新的機會類公告（Gemini key 讀 repo secret，沒設定就略過解析）→ build_feed／build_units → 資料變動 commit 回 repo → 部署 `feed/` 到 Pages。YAML 已用 js-yaml 解析檢查，**尚未在 GitHub 上實際執行**。
  - **已發布（12/17 23:51）**：使用者建 repo 並放 secret、開 Pages 後手動執行 workflow 成功。線上 `announcements.json` 32 則（0 則模擬）、`units.json` 8 個單位 156 則貼文；用 App 的驗證程式（`isAnnouncementFeed`／`isUnitsFeed`）檢查通過，與內建資料比對無新增或變動（本次沒有新公告）。workflow 自動 commit 資料回 repo（fe6440f）。`app.json` 的 `extra.feedBaseUrl` 已填 Pages 網址。
  - ~~尚未實際發布~~（以下為發布前的說明）：使用者要建 repo、放 secret、開 Pages（步驟見 `docs/PUBLISH_GITHUB_PAGES.md`）。完成前 App 只用內建資料；完成後要把 Pages 網址填進 `app.json` 並重新打包。
  - 風險（如實）：自動解析的新公告沒有人工逐則核對；`scrape_dyu.py` 的關鍵字漏掉的機會不會進來；GitHub 排程可能延遲。
- **EAS 打包成功**：
  - 指令（在 `mobile/`）：`npx eas-cli build -p android --profile preview --no-wait`；查詢：`npx eas-cli build:list --platform android --limit 1`。
  - EAS 專案：https://expo.dev/accounts/charlemagne1022/projects/yezhi（`app.json` 的 `extra.eas.projectId`）。
  - 成功的建置：https://expo.dev/accounts/charlemagne1022/projects/yezhi/builds/7d5500f8-a1fc-4199-b438-0476a9f3d779（commit d95e364，2026/12/17 22:51–23:15）。
  - 第一次失敗的建置 1d067885（commit f03f14c）：Install dependencies 階段 `npm ci` 不同步。
  - 注意：這個 APK 是 commit d95e364 的版本，**不含**之後的功能（下載更新等）；功能凍結後要再打包一次最終版。
  - 更正：先前說加 `mobile/.npmrc`，最後**沒有加**——用 `overrides` 讓不加旗標的 `npm ci` 就能通過，本機與雲端行為一致。
- **追蹤單位**（pipeline `build_units.py` → `feed/units.json`、App 內建 `bundled-units.json`）：
  - 行政單位都在一般行政公告（pool_ID=1），用每則的 `org_ID` 區分：學務處 2700（84 則）、教務處 2400（30）、研發處 2900（4）、國際暨兩岸交流處 2950（6）。
  - 系所各有自己的 pool_ID（掃描 51xx 得到）：資工 5100（18 則）、企管 5110（7）、資管 5120（3）、會計資訊 5140（3）。
  - 8/1–12/17 共 155 則貼文，**只存標題、日期、連結**；一般公告不做 AI 解析。
  - 其中 27 則是已經 AI 解析的機會類公告，會帶 `announcement_id`，動態牆才能顯示符合狀態與推薦理由。
  - 新系所 pool 的關鍵字公告：企管系 3 則（皆已截止）經 `scrape_dyu.py --pool` 擷取並解析，App 內建公告增為 32 則。
  - 請求：每個 pool 只抓 1 次列表頁，間隔 3 秒；掃描 51xx 約 100 次請求（間隔 2 秒），只讀每頁的單位名稱。
- **@/core 追蹤單位**（`units.ts`）：追蹤／取消追蹤、各單位通知開關、動態牆（含 `is_new`、機會公告的 `recommendation`）。
  追蹤清單、通知開關、已讀紀錄只存 AsyncStorage（本機），一鍵清除會全部刪除。
  **沒追蹤的單位發出的機會公告仍在首頁推薦**（測試：未追蹤資工系，競賽公告仍在推薦清單；追蹤前後推薦清單完全相同）。
- **本機通知**（`notifications.ts`）：
  - 截止提醒：已收藏公告，截止前 3 天與 1 天的 9:00；兩個時間都過了就改在截止前 3 小時提醒一次（例：12/18 23:00 截止，12/17 晚上才收藏 → 12/18 20:00 提醒）。收藏／取消收藏／改設定自動重排。
  - 單位新公告通知：每個單位獨立開關，同一單位多則合併成一則，每則公告只通知一次，點開機會公告 → 公告詳情、一般公告 → 原始網頁。
  - 測試（模擬 expo-notifications，28 項全過）：權限被拒絕時不啟用、關閉總開關不排程、已截止不排程、取消收藏取消提醒、清除資料取消所有排程、追蹤當下既有公告不通知。
  - **限制（如實）**：新公告通知要等「公告資料更新」才會發生；目前 App 只用內建資料，下載更新機制（待辦 #7）尚未做，所以新公告通知目前**只有程式與模擬測試，沒有實機效果**。
  - 尚未在實機驗證任何通知（Expo Go 可測本機通知；`sendTestNotification()` 可用來確認手機有顯示）。

### 2026-12-16 深夜
- AI 解析新增**資格證據檢查**（`parse_ai.py check_evidence`，`--recheck` 可不呼叫 AI 重跑）：發現改 Prompt 後 AI 仍編造身分資格，5 則已修正。
- 收藏與追蹤核心：`updateTracking`／`getTracking`（申請進度、備註，敏感，只存本機）、收藏清單排序（未截止 → 無截止日 → 已截止）、`useCountdown`／`useNow`。
- 自帶 AI 核心（`core/ai.ts`、`core/ai-gemini.ts`）：
  - API key 存 expo-secure-store，UI 只能查詢「有沒有 key」。
  - 只送非敏感白名單欄位；自由描述若疑似含經濟狀況、身分、成績、姓名、學號、申請紀錄，`previewAiPayload()` 回傳 `blocked_reasons`，`analyzeNeeds()` 拒絕送出。
  - 測試（scratchpad 腳本，23 項全過）：prompt 不含任何敏感值；8 種自由描述擋下／放行正確；401／404／429／503／逾時的錯誤訊息。
  - **真實呼叫**（開發用 key，Demo 人物的非敏感需求）：7.3 秒回傳；本競賽推薦分數 50 → 65、SITCON 40 → 55，推薦原因多了「對創新應用有興趣」。
  - 修改非敏感需求後，舊的 AI 篩選條件標記 `stale: true`，提醒重新分析。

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

### 3.5.1 12/18 擴充後的全校統計（`pipeline/data/stats_overall.json`，`py stats_overall.py` 可重算）
範圍 2026-08-01 ~ 2026-12-18；來源只有學校公告系統的公開頁面，請求間隔 2.5–3 秒，沒有任何模擬或推測的公告。

| 項目 | 數字 |
|---|---|
| 可追蹤單位 | **45 個**（4 個行政處室＋2 個公告分類〔徵才／工讀、新生獎學金〕＋39 個系所／學程） |
| 單位貼文 | **438 則**（同一則公告可出現在多個單位；去重後 382 則） |
| 機會公告（已由 Gemini flash-lite 解析並收錄） | **68 則**：競賽 26、獎學金 19、實習 15、活動 7、其他 1；其中 63 則連到單位貼文 |
| 目前仍開放（有截止日且未過期，截至 12/18 14:30） | **9 則**（另有 3 則公告沒寫截止日） |

- 探測：系所的 pool_ID 掃描 5000–5999（約 900 個請求，間隔 2.5 秒），找到 66 個名稱；這學期（8/1 起）有貼文的才列入單位，沒貼文的 21 個 pool（多為已改名停用的舊系名）不列入，有貼文後會自動出現。
- 「學務處（含生輔組、課外組）」「職涯發展」：學校公告系統沒有為生輔組、課外組、職涯發展中心另設 org_ID／pool，它們的公告都是以「學生事務處」（org 2700）發布，所以**沒有獨立單位**，已涵蓋在學務處中；職涯相關的徵才與實習改由「徵才／工讀公告」（pool 4）追蹤。這是學校資料結構的限制，不是遺漏。
- 本批新解析 39 則，全部成功（0 失敗）；證據檢查移除 1 項原文找不到的身分條件（國際生）。解析結果**未全數人工審核**，錯誤可能性與 §3.6 相同；「徵件」類公告含不少藝術駐村、展覽徵件，不一定適合所有學生，由 App 的資格比對與使用者判斷。
- 未涵蓋：pool 1 中的其他單位（總務處、圖書暨資訊處、公關事務中心、國際語言中心等）未列為可追蹤單位；一般公告若標題不含機會關鍵字不會被解析。
- 資料更新方式：`list_pools.py` 提供要擷取的 pool 清單，GitHub Actions 每 6 小時自動跑；`build_units.py --feed-only` 只更新發布用的 `feed/units.json`，**不動 App 內建資料**（內建的 8 個單位只在發版時更新，App 啟動後會下載新版）。

- **內建資料已更新（12/18 14:50，只換資料檔）**：`bundled-feed.json`（68 則）與 `bundled-units.json`（45 個單位、438 則貼文）已換成與 GitHub Pages 相同的內容（Actions 第 4 次成功，14:43 發布）。
  電腦上驗證：內容與 Pages 逐項相同、0 則模擬、App 的格式驗證通過、全部測試通過（示範條件的首頁推薦從 3 則變 8 則、14 天內截止 2 則）。**未在手機驗證**。

## 3.6 AI 解析的錯誤與處理機制（簡報用）

原則：**AI 解析結果不直接相信**。每一則都保留原文、記錄解析問題，並經過程式檢查與人工核對表。

### 實際抓到的 4 類錯誤（12/16，皆為真實案例）

| # | 錯誤類型 | 真實案例 | 影響 | 處理 |
|---|---|---|---|---|
| 1 | **編造資格** | 「教育部清寒優秀學生勵學獎學金」：原文列出低收、中低收、身障、特殊境遇家庭、原住民等，AI 多填了原文沒有的「新住民子女」「單親家庭」 | 不符資格的學生會被誤判為符合 | ① Prompt 明訂「只能填原文明確列出的項目」——**實測後 AI 仍會編造**，所以再加 ② **程式證據檢查**：每個身分／經濟條件都要在原文（含 PDF 附件文字）找到對應字詞，找不到就移除並記錄。共修正 5 則公告（移除新住民子女 3 次、單親家庭 2 次、境外生 2 次） |
| 2 | **「或」條件無法表達** | 同一則獎學金：「經濟不利**或**特殊身分擇一即可」，但資料格式只能表示兩者都要 | 低收入戶學生會被誤判為不符合 | 資料格式新增 `economic_or_identity`，媒合引擎合併成一項比對，5 種情境測試通過 |
| 3 | **多軌道條件混在一起** | SITCON 2027：「遠道而來票（偏鄉學生）」與「開源築夢計畫（經濟負擔較重）」兩種管道，AI 把經濟弱勢當成所有人的條件 | 大部分學生看不到這個機會 | Prompt 規定多管道時只填共同條件，各管道條件寫成「需自行確認」 |
| 4 | **置頂舊公告被當成新機會** | 2023–2024 年的「各類新生入學獎助學金資訊」一直置頂，網頁有效日期到 2027 | 過期機會會顯示為「開放中」 | 只收錄範圍內發布的公告（8/1 之後）；統計也只算範圍內 |

另外記錄的狀況：
- 原文本身有矛盾時 AI 不一定會指出（本競賽辦法的總獎金寫了 90,000／86,000／84,000 三種數字）。
- 使用者提供的競賽辦法 PDF 與學校公告附件完全相同 → 用檔案雜湊比對去重，改用有正式網址的公告。

### 處理機制

| 機制 | 做法 | 本次數據 |
|---|---|---|
| 結構化輸出 | Gemini 依 JSON schema 輸出，欄位、列舉值固定 | 成功的解析全部符合格式 |
| 重試與退避 | 遇到 429／5xx／逾時，等 10、20、40 秒重試 | 16 次解析是重試後才成功 |
| 備用模型 | 主模型重試 3 次仍失敗 → 換備用模型 | 主模型 `gemini-3.5-flash-lite` 44 次、備用 `gemini-3.6-flash` 2 次；`gemini-3.8-flash` 當晚多次 503／504 逾時 |
| 失敗如實記錄 | 每次呼叫寫入 `pipeline/data/parse_log.jsonl`，失敗不會產生假資料 | 最後仍失敗 1 則（保留前一版結果，已截止） |
| 程式檢查 | 日期格式與時區、年級 1–7、成績 0–100、摘要長度；**資格證據檢查**（身分、經濟條件需有原文依據）；問題寫入 `ai.issues` | 格式問題 0 則；證據檢查移除編造資格 5 則 |
| AI 自我回報 | Prompt 要求 AI 把不確定處寫進 `issues`、給信心等級 | 全部 43 份解析結果（含範圍外的置頂舊公告）中 20 份有 issues（多為「原文未寫截止時刻」）；信心 high 42、low 1 |
| App 端警示 | `confidence = low` 或有 `issues` → 公告顯示「AI 解析可能有誤，請以原始公告為準」，並提供原文與原始連結 | — |
| 人工核對表 | `build_feed.py` 產生 `pipeline/data/review.md`，每則列出 AI 結果、資格原文、勾選「正確／有誤」 | 待使用者核對 3 則開放中公告 |
| 去重與更新偵測 | 同標題只留最新；內容雜湊改變 → revision + 1、記錄異動 | 去除重複 1 則 |

簡報可用的一句話：「AI 負責把雜亂公告變成結構化資料，但我們設計了程式檢查、重試與人工核對，
並在 App 中永遠附上原文與原始連結，讓學生可以自己確認。」

## 3.9 12/18 凍結前最終檢查（電腦上）
- `git pull`：本機與 origin/main 同步（最後一個 Codex commit：15e1065）。
- `tsc --noEmit`、`expo lint`：0 錯誤、0 警告。`expo export --platform android`：成功（JS 可打包）。
- 全部測試通過：追蹤單位／通知（check_units）、下載更新 13 項、未設定／示範條件、問 AI 30 項＋真實 key 呼叫、重試與備用模型 17 項、需求分析＋真實 key 呼叫、真實 Pages 資料格式驗證（32 則公告、8 單位、156 則貼文）。
- 模擬資料：內建與已發布資料皆 0 則模擬；程式不再載入模擬公告；`mobile/src/mock/` 只剩示範條件（`demo.mock.ts`，標示為示範）。
- 機密：`.env` 被 `.gitignore` 忽略，沒有任何 `.env` 被 commit（只有 `.env.example`），程式與歷史中找不到 key 值。
- 未涵蓋：以上都是電腦上的測試，沒有任何一項是在手機上跑的；通知送達、App 內下載更新、AI 在手機上的重試仍需實機驗證。
- 之後只修會讓 App 閃退或 demo 失敗的 bug。

---

## 4. 下一步（Claude Code）

1. 使用者實機測試（`docs/TESTING_EXPO_GO.md`），回報問題。
2. 使用者人工檢查 `pipeline/data/review.md`（至少 3 則開放中的公告）。
3. **給 Codex**（核心已可用，見 API_CONTRACT §5.5、§5.6、§5.7、§5.8、§5.8.1）：
   - **追蹤單位**：單位列表（`useUnitStates`）＋追蹤／通知開關；動態牆（`useUnitFeed`）；單位頁（`getUnitFeed({unit_id})`）。詳見 §5.8.1。
   - **通知設定**：總開關與提醒天數（`saveNotificationSettings`）、「傳送測試通知」（`sendTestNotification`）。
   - 公告詳情／追蹤頁：申請進度選單（`updateTracking`，狀態見 `LABELS.trackingStatus`）與備註；倒數用 `useCountdown`。
   - 個人中心「AI 設定」：啟用開關、API key 輸入（只顯示「已設定」，不可回顯）、模型；
     「分析我的需求」→ 先顯示 `previewAiPayload()` 的欄位與 `notice`（`blocked_reasons` 非空時停用送出）→ 確認後 `analyzeNeeds()` → 顯示 `explanation` 與標籤。
4. Claude：本機通知（截止前提醒）→ EAS Build APK（需使用者登入 Expo 帳號）。
   參考舊專案：大葉公告網址格式 `https://bulletin.dyu.edu.tw/index.php?msg_ID=<ID>`；
   舊專案的 `announcements.json` 內文是人工／程式產生的摘要，**不當作真實資料使用**。
2. 自帶 AI → 通知 → EAS 打包 → 發布（主線完成後）。

---

## 5. 已知問題

- `app.json` 的 Android 套件名稱暫定 `com.yezhi.campus`，App 名稱暫定「葉知」；正式命名後再改（打包後不宜再改套件名稱）。
- App icon、啟動畫面目前是 Expo 預設圖。
- 表單的學院／科系選項目前由公告資料整理而來，尚未有大葉完整系所清單。
- ~~真實機會多數已截止，模擬公告補足畫面~~（12/18 已移除模擬公告，見 §3 12/18）。原文：真實機會多數已截止（30 則中 27 則），Demo 首頁的真實公告只有 3 則；模擬公告仍混在資料中補足畫面（有「模擬」標示）。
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

- [2026-12-18] [狀態：待處理] §5.6.1 的 buildAdvicePayload 會傳送 starts_at，advicePayloadFields 未列出。請在核心預覽補上非空的公告開始時間。UI 已暫時由公告欄位補顯示，核心回傳相同值時不重複列出。

格式：`- [日期] [狀態：待處理／已處理／不採用] 需求說明（原因）`

- [2026-12-16] [狀態：已處理] 請補 Expo SDK 58 相容的 ESLint 開發依賴與設定。現有 `npx expo lint` 會嘗試自動安裝，Codex 未修改共用設定。
  → Claude：已加入 eslint 9 + eslint-config-expo 58、`eslint.config.js`、`npm run lint`。ESLint 10 與 eslint-plugin-react 不相容，固定用 9。
    安裝時需 `--legacy-peer-deps`（既有的 react-dom 19.3.1 與 react 19.3.0 peer 衝突，只影響 web，與 Android 無關）。
- [2026-12-16] [狀態：已處理] API_CONTRACT §5.9 可更新示範入口為「個人中心 → 載入模擬人物 → 回首頁看推薦」。原驗證頁已由分頁路由取代。

（目前無）

---

## 8. Codex 進度

- [2026-12-18] §5.6 v1.7：需求分析與公告適合度詢問已接上 onProgress，顯示重試及改用備用模型的訊息，完成或失敗後清除。AI 設定模型留白時顯示 DEFAULT_AI_MODEL，保留自訂模型。tsc、Expo lint、Android JS 匯出通過。用替身回呼驗證兩頁的重試、備用模型、失敗重送、成功清除與預設模型提示，未連線 Gemini 或實機測試。

- [2026-12-18] 公告詳情接上「問 AI：這個適合我嗎？」。未就緒導至 AI 設定，未填需求導至個人中心。預覽逐欄顯示、阻擋原因與完整 notice，確認時重驗。適合度與資格比對分開，含準備清單、固定提醒、原始連結及本機快取過期提示。tsc、Expo lint、Android JS 匯出通過。替身測試涵蓋導向、阻擋、取消、內容變動、連點、快取、重新詢問和逾時；未實際呼叫 Gemini 或測試手機。

- [2026-12-17] ③ 追蹤 → 動態牆／單位與單位詳情完成。一般公告外連，機會公告可看比對、收藏與詳情。含追蹤、各單位通知、通知總開關、提醒天數和測試通知。已補舊收藏無紀錄時的進度入口。tsc、Expo lint、Android JS 匯出通過。替身測試涵蓋舊收藏、155 筆內建貼文分流、追蹤、權限被拒與測試通知排程回應。手機通知送達、實際 Gemini 分析、重啟後儲存仍待實機驗證，已安裝舊 APK 需重新建置才會包含本次 UI。

- [2026-12-17] ② 個人中心 → AI 設定與需求分析。支援開關、模型、遮蔽 key 輸入與更換／刪除、逐欄預覽與 notice、阻擋原因、確認前重驗、分析結果與清除。一般條件可編輯需求描述。tsc、Expo lint 與替身測試（阻擋、空欄、取消、資料變動、重複確認）通過，未使用實際 key 或連線分析。

- [2026-12-17] ① 追蹤與已收藏詳情可展開進度選單和本機備註（useTracking、updateTracking），取消收藏前提示刪除紀錄。公告列與詳情用 useCountdown。tsc、Expo lint 通過，待手機確認儲存後重啟。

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
