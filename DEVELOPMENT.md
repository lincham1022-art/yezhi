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
| 1 | AI 公告解析：JSON 格式 + Prompt + Python 腳本，跑 10–20 則**真實公告** | Claude | 🟡 | Gemini；key 由使用者放 `.env` |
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

---

## 4. 下一步（Claude Code）

1. 收集 10–20 則真實公告（獎學金、競賽優先，包含海報或 PDF），撰寫 Prompt 與解析腳本。
   參考舊專案：大葉公告網址格式 `https://bulletin.dyu.edu.tw/index.php?msg_ID=<ID>`；
   舊專案的 `announcements.json` 內文是人工／程式產生的摘要，**不當作真實資料使用**。
2. 自帶 AI → 通知 → EAS 打包 → 發布（主線完成後）。

---

## 5. 已知問題

- `app.json` 的 Android 套件名稱暫定 `com.yezhi.campus`，App 名稱暫定「葉知」；正式命名後再改（打包後不宜再改套件名稱）。
- App icon、啟動畫面目前是 Expo 預設圖。
- 表單的學院／科系選項目前由公告資料整理而來，尚未有大葉完整系所清單。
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

（目前無）

---

## 8. Codex 進度

格式：`- [日期] 完成的畫面／元件，已知問題`

（目前無）

---

## 9. AI 工具使用紀錄（簡報需要）

| 工具 | 用途 |
|---|---|
| Claude Code（Anthropic，Claude Opus 5.5） | 核心程式、資料處理、爬蟲與 AI 解析腳本、媒合引擎、文件 |
| Codex（OpenAI） | UI/UX 設計、畫面與元件 |
| （待定）Gemini API | 公告文字、海報、PDF 解析成結構化 JSON；自帶 AI 需求分析 |
