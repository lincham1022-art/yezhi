# API_CONTRACT.md — 葉知 資料格式與函式介面

> 負責人：Claude Code。Codex 只讀；需要新增或修改欄位、函式，請寫在 DEVELOPMENT.md「變更請求」。
> 版本：schema 1.0（2026-12-16）
> TypeScript 定義：`mobile/src/core/types/index.ts`（本文件與型別檔不一致時以本文件為準，並回報）。

---

## 0. 總覽

```
pipeline/（Python，Claude Code）  ──產生──▶  feed/announcements.json（靜態 JSON，公開資料）
                                                     │ App 下載或內建
                                                     ▼
mobile/src/core/（Claude Code）  公告資料庫、個人資料、媒合引擎、收藏、AI、通知
        ▲  只透過 `@/core` 匯出的函式與 hooks
mobile/src/screens、components、theme、app/(路由)（Codex）  畫面
```

**唯一規則：UI 只能從 `@/core`（`mobile/src/core/index.ts`）匯入函式，從 `@/core/types` 匯入型別。**
不要直接 import `@/core/storage/...` 等內部模組，也不要自行讀寫 AsyncStorage / SecureStore。

---

## 1. 檔案與資料夾負責人

| 路徑 | 負責人 | 說明 |
|---|---|---|
| `CLAUDE.md` | 使用者 | 需求來源，AI 不修改 |
| `API_CONTRACT.md`、`DEVELOPMENT.md` | Claude Code | Codex 可以在 DEVELOPMENT.md 的「變更請求」「Codex 進度」兩區**新增**內容 |
| `AGENTS.md`（根目錄） | Claude Code | 給 Codex 的入口說明 |
| `design/` | Codex（舊版參考 v0.1） | 只供參考，不屬於正式專案，不修改 |
| `pipeline/` | Claude Code | Python 擷取、AI 解析、發布腳本 |
| `feed/` | Claude Code | 發布用靜態 JSON（GitHub Pages 來源） |
| `mobile/package.json`、`app.json`、`tsconfig.json`、`eas.json`、`babel.config.js` | Claude Code | 共用設定；Codex 需要新套件請提變更請求 |
| `mobile/AGENTS.md` | Expo 產生 | Expo 開發守則，兩邊都要遵守 |
| `mobile/src/app/_layout.tsx` | Claude Code | App 進入點（初始化、Provider） |
| `mobile/src/app/**`（`_layout.tsx` 以外） | Codex | 路由檔，建議只做薄包裝、import `src/screens` |
| `mobile/src/screens/**` | Codex | 各頁面 |
| `mobile/src/components/**` | Codex | 共用元件 |
| `mobile/src/theme/**` | Codex | 顏色、字級、深色模式 |
| `mobile/assets/ui/**` | Codex | UI 用圖片、圖示 |
| `mobile/assets/`（其他，含 App icon） | Claude Code | Codex 可提供新 icon 檔並提變更請求 |
| `mobile/src/core/**` | Claude Code | 核心邏輯、型別、本機儲存、媒合、AI、通知 |
| `mobile/src/mock/**` | Claude Code | 模擬資料（檔名含 `mock`） |
| `mobile/src/dev/**` | Claude Code | 功能驗證用的最低限度測試畫面（正式版不顯示） |
| `submission/` | 使用者＋Claude Code | 繳件用簡報、影片、ZIP |

---

## 2. 公告資料格式（Announcement）

### 2.1 Feed 最外層

```jsonc
{
  "schema_version": "1.0",
  "generated_at": "2026-12-16T20:00:00+08:00",
  "is_mock": false,               // 整份檔案是否為模擬
  "note": "資料說明",
  "announcements": [ /* Announcement[] */ ]
}
```

### 2.2 Announcement 欄位

| 欄位 | 型別 | 說明 |
|---|---|---|
| `id` | string | 真實：`<來源代碼>-<原站ID>`（如 `dyu-bulletin-79708`）；模擬一律 `mock-` 開頭 |
| `is_mock` | boolean | **true 時 UI 必須顯示「模擬」標示** |
| `title` | string | 公告標題（模擬資料標題以 `[模擬]` 開頭） |
| `category` | `scholarship` / `competition` / `internship` / `research` / `activity` / `other` | 類別 |
| `summary` | string | AI 摘要，60–120 字 |
| `highlights` | string[] | 重點 3–5 點 |
| `tags` | string[] | 興趣標籤（如 `AI`、`程式設計`），用於媒合 |
| `deadline_at` | ISO 8601 \| null | 截止時間（+08:00）；無或不確定為 null |
| `deadline_text` | string \| null | 截止時間原文 |
| `starts_at` | ISO 8601 \| null | 開始申請時間 |
| `benefit` | `{ amount_twd: number\|null, text: string\|null }` | 金額／獎項。`amount_twd` 是**單一得獎者／受補助者（每組、每案）可得的最高金額**，不是總獎金或預算；只有總額時為 null；每月給付時填每月金額且 `text` 含「每月」（UI 會顯示「每月最高」） |
| `eligibility` | Eligibility | 見 2.3 |
| `requirements` | `{ interview: boolean\|null, online: boolean\|null, team_size: {min,max}\|null, documents: string[] }` | 申請方式 |
| `goal_tags` | Goal[] | 適合的目標（見 3.2） |
| `attachments` | `{ type: 'pdf'\|'image'\|'doc'\|'other', url, name, parsed }[]` | 附件 |
| `source` | `{ url, site, publisher, published_at, fetched_at }` | **原始來源網址與擷取時間（必填）** |
| `contact` | string \| null | 聯絡方式原文 |
| `ai` | `{ model, parsed_at, confidence: 'high'\|'medium'\|'low', issues: string[] }` | 解析資訊；`issues` 如實記錄解析問題 |
| `raw_text` | string | 公告原文（含附件擷取文字），原文對照用 |
| `content_hash` | string | 內容雜湊，偵測更新 |
| `revision` | number | 版本，內容變動時 +1 |
| `changes` | string[] | 與上一版的重要異動（如「截止日延長至 12/25」），首頁「重要異動」使用 |

### 2.3 Eligibility（申請資格）

**所有欄位 null = 不限或公告未提及。** 只有結構化欄位會自動比對。

| 欄位 | 型別 | 比對對象 |
|---|---|---|
| `departments` | string[] \| null | `nonSensitive.department` |
| `colleges` | string[] \| null | `nonSensitive.college` |
| `grades` | number[] \| null | `nonSensitive.grade` |
| `degrees` | `('bachelor'\|'master'\|'phd')[]` \| null | `nonSensitive.degree` |
| `min_avg_score` | number \| null | `sensitive.avg_score`（百分制） |
| `economic_status` | EconomicStatus[] \| null | `sensitive.economic_status`（具備其一即符合） |
| `identities` | Identity[] \| null | `sensitive.identities`（具備其一即符合） |
| `economic_or_identity` | boolean（選填，預設 false） | true = 經濟狀況與特殊身分**擇一**符合即可，合併為一項「經濟或身分條件」比對 |
| `other_conditions` | string[] | 無法結構化的條件 → 一律「需自行確認」 |
| `source_text` | string \| null | 資格段落原文 |

EconomicStatus：`low_income` 低收入戶、`mid_low_income` 中低收入戶、`hardship` 其他經濟困難
Identity：`indigenous` 原住民、`disabled` 身心障礙、`disabled_parent` 身障人士子女、`new_resident_child` 新住民子女、`single_parent_family` 單親、`international` 境外生、`overseas_chinese` 僑生／港澳生

中文顯示名稱由 `@/core` 的 `LABELS` 提供（見 5.7），UI 不要自己寫對照表。

---

## 3. 個人資料格式（Profile，只存在手機本機）

```ts
interface Profile {
  sensitive: SensitiveProfile;       // 🔒 永遠不送出
  nonSensitive: NonSensitiveProfile; // 只有啟用自帶 AI 且使用者確認後才可送出
  aiFilters: AiDerivedFilters | null;
  updated_at: string | null;         // null = 尚未設定過（首頁可引導設定）
}
```

### 3.1 SensitiveProfile 🔒

| 欄位 | 型別 | 說明 |
|---|---|---|
| `name` | string \| null | 姓名（選填，只用於本機顯示） |
| `student_id` | string \| null | 學號（選填） |
| `economic_status` | EconomicStatus[] \| null | **null = 未填寫**；`[]` = 皆不具備 |
| `identities` | Identity[] \| null | **null = 未填寫**；`[]` = 皆不具備 |
| `avg_score` | number \| null | 上學期平均（百分制），null = 未填寫 |

申請紀錄（TrackingItem 的 status、note）也屬敏感，同樣不送出。

### 3.2 NonSensitiveProfile

| 欄位 | 型別 | 說明 |
|---|---|---|
| `college` | string \| null | 學院 |
| `department` | string \| null | 科系（全名，如「資訊工程學系」） |
| `degree` | `'bachelor'\|'master'\|'phd'` \| null | 學制 |
| `grade` | number \| null | 年級 |
| `interests` | string[] | 興趣標籤 |
| `goals` | Goal[] | `graduate_school` 升學、`employment` 就業、`startup` 創業、`study_abroad` 出國、`certificate` 證照、`earn_money` 獎助金 |
| `preferences` | `{ avoid_interview: boolean, prefer_online: boolean, team: 'solo'\|'team'\|'any' }` | 偏好 |
| `free_text` | string | 自由描述（只在自帶 AI 分析時使用） |

學院／科系清單、興趣標籤建議清單由 `getOptions()` 提供（見 5.7），會依真實公告整理，不在此寫死。

### 3.3 AiDerivedFilters（自帶 AI 產生，存本機）

`{ generated_at, provider: 'gemini', model, interest_tags: string[], boost_categories: Category[], keywords: string[], explanation: string }`

---

## 4. 媒合結果格式（MatchResult，本機規則比對）

```ts
interface MatchResult {
  announcement_id: string;
  verdict: 'eligible' | 'likely' | 'unknown' | 'ineligible';
  score: number;              // 0–100
  checks: CriterionCheck[];   // 每項資格的比對
  reasons: MatchReason[];     // 推薦原因（單點）
  reason_summary: string;     // 一句話：「你符合：資工系、三年級、有升學意願」
  warnings: string[];         // 「需要面試（你設定了不想面試）」
  countdown: Countdown;
}
interface CriterionCheck { key; status: 'met'|'not_met'|'unknown'|'manual'; label; detail; sensitive: boolean }
interface MatchReason   { type: 'eligibility'|'interest'|'goal'|'preference'|'benefit'|'deadline'; text }
interface Countdown     { urgency: 'expired'|'urgent'|'soon'|'normal'|'none'; days_left; hours_left; label }
interface Recommendation { announcement: Announcement; match: MatchResult; saved: boolean }
```

### 4.1 判定規則

- `checks` 只列出公告**有限制**的條件（null 的條件不列）。
- 任一 `not_met` → `ineligible`（score = 0）。
- 否則有任一 `unknown`（使用者沒填該欄）→ `unknown`。
- 否則有 `manual`（`other_conditions`）→ `likely`。
- 否則 → `eligible`。
- `CriterionCheck.sensitive = true` 的項目（成績、經濟、身分），UI 可標示「🔒 僅在本機比對」。
- **還沒填任何判斷資格需要的條件**（學院、科系、學制、年級、成績、經濟條件、特殊身分全是空的；興趣、目標、偏好不算）時，
  `isProfileEmpty(profile)` 為 true：`verdict` 一律 `unknown`（顯示「資料不足」，**不得顯示「符合」或「可能符合」**），
  `reason_summary` = 「尚未設定條件，無法判斷是否符合」，分數 20。已填部分條件時，維持「你符合：…（另有 N 項需自行確認，M 項資料未填）」。
- 已設定條件但公告沒有任何可由使用者資料自動判斷的條件時，`reason_summary` 不得寫「符合申請資格」：公告沒列限制條件 →「公告未列出限制條件」；有條件但都要自行確認 →「沒有可自動判斷的條件，請自行確認公告資格（…）」。
- UI：`isProfileEmpty(profile)`（`@/core`，同步）為 true 時，首頁最上方顯示「設定你的條件，才能看到適合你的機會」，點了進個人中心。

### 4.2 分數（score）

非 ineligible 時：基本分 40（eligible）／35（likely）／20（unknown），加上
興趣標籤相符每項 +10（上限 30）、目標相符 +15、偏好相符（免面試、線上）各 +5、
與偏好衝突各 −10、`aiFilters` 加分類別 +5。結果限制在 0–100。**已截止一律 0。**
（實作時如調整權重，會更新本節。）
- 興趣：`nonSensitive.interests` 與 `aiFilters.interest_tags` 比對公告 `tags`（不分大小寫）；
  `aiFilters.keywords` 比對標題與摘要。
- 偏好衝突以 `warnings` 呈現；需組隊（min ≥ 2）一律加 warning。
- `ai.confidence = 'low'` 或 `ai.issues` 非空時加 warning「AI 解析可能有誤，請以原始公告為準」。

### 4.3 倒數（Countdown）

- `days_left = Math.floor((deadline − now) / 1 天)`，`hours_left` 同理以小時計。
- `urgency`：無截止日 `none`；已過 `expired`；`days_left ≤ 3` `urgent`；`≤ 7` `soon`；其他 `normal`。
- `label`：`剩 N 天`；不足 1 天顯示 `剩 N 小時`；`已截止`；`無截止日`。

### 4.4 推薦原因文字

`reason_summary` 格式固定為「你符合：A、B、C」，最多 4 項，順序為 資格 → 目標 → 興趣 → 偏好；
有需自行確認或未填資料時附加「（另有 N 項需自行確認，M 項資料未填）」；ineligible 時為「不符合：<條件名稱>」；
已截止為「已截止」；沒有任何原因時為「符合申請資格」。
- 資格原因只用**非敏感**條件（學院、科系、年級；沒有更具體原因時才列學制）。
  **成績、經濟、身分不放進推薦原因**，只出現在 `checks`（`sensitive: true`），避免在首頁或錄影中曝光。

---

## 5. 前端可呼叫的函式介面（`import { ... } from '@/core'`）

狀態欄：⬜ 未實作、🟡 實作中、✅ 已完成。最新狀態以 DEVELOPMENT.md 為準。
所有 async 函式失敗時 throw `Error`（訊息為繁體中文，可直接顯示）。

### 5.1 初始化

| 函式 | 參數 | 回傳 | 說明 | 狀態 |
|---|---|---|---|---|
| `initCore()` | — | `Promise<void>` | 由根 `_layout.tsx` 呼叫，載入本機資料；畫面不需呼叫 | ✅ |

### 5.2 公告

| 函式 | 參數 | 回傳 | 說明 | 狀態 |
|---|---|---|---|---|
| `getAnnouncements()` | — | `Promise<Announcement[]>` | 全部公告（含模擬，依 `published_at` 新到舊） | ✅ |
| `getAnnouncement(id)` | `id: string` | `Promise<Announcement \| null>` | 單則 | ✅ |
| `searchAnnouncements(query, filters?)` | `query: string`, `filters?: SearchFilters` | `Promise<Recommendation[]>` | 標題、摘要、標籤全文搜尋 | ✅ |
| `getFeedInfo()` | — | `Promise<FeedInfo>` | 資料來源、更新時間、筆數、模擬筆數 | ✅ |
| `refreshFeed()` | — | `Promise<RefreshResult>` | 下載 `announcements.json` 與 `units.json`（網址在 `app.json` 的 `extra.feedBaseUrl`），驗證格式後存本機快取；失敗或未設定網址時沿用目前資料，`ok=false` 並附 `error`（可直接顯示）。App 啟動時 `initCore` 已自動背景呼叫一次，畫面可做「下拉更新」再呼叫。比目前舊的資料不會覆蓋；下載後比對新貼文，追蹤單位且開了通知者發本機通知。`RefreshResult` 另有 `new_posts`、`updated` | ✅（程式與模擬測試完成；等 Pages 網址設定後才會真的連網） |

### 5.3 推薦與媒合

| 函式 | 參數 | 回傳 | 說明 | 狀態 |
|---|---|---|---|---|
| `getRecommendations(options?)` | `{ includeIneligible?: boolean; includeExpired?: boolean; limit?: number }` | `Promise<Recommendation[]>` | 首頁推薦，依 score 高到低；預設排除 ineligible 與已截止 | ✅ |
| `getRecommendation(id)` | `id: string` | `Promise<Recommendation \| null>` | 公告詳情用（含資格比對與推薦原因） | ✅ |
| `getUpcomingDeadlines(days?)` | `days = 14` | `Promise<Recommendation[]>` | 近期截止（未截止、非 ineligible），依截止時間近到遠 | ✅ |
| `getImportantChanges()` | — | `Promise<Recommendation[]>` | `changes` 非空且使用者尚未看過的公告 | ✅ |
| `markChangesSeen(id)` | `id: string` | `Promise<void>` | 標記異動已讀 | ✅ |
| `getCountdown(deadline_at, now?)` | `string \| null`, `Date` | `Countdown` | **同步**純函式，畫面每分鐘可重算 | ✅ |

### 5.4 個人資料

| 函式 | 參數 | 回傳 | 說明 | 狀態 |
|---|---|---|---|---|
| `getProfile()` | — | `Promise<Profile>` | 未設定時回傳預設空白檔（`updated_at = null`） | ✅ |
| `saveSensitiveProfile(p)` | `SensitiveProfile` | `Promise<void>` | 🔒 只存本機 | ✅ |
| `saveNonSensitiveProfile(p)` | `NonSensitiveProfile` | `Promise<void>` | 存本機；若已有 aiFilters 會標記為需重新分析 | ✅ |
| `clearAllData()` | — | `Promise<void>` | 一鍵清除：個人資料、收藏、API key、快取（通知排程待通知功能完成後加入） | 🟡 |

### 5.5 收藏與追蹤

| 函式 | 參數 | 回傳 | 說明 | 狀態 |
|---|---|---|---|---|
| `getSaved()` | — | `Promise<Recommendation[]>` | 已收藏：未截止（近到遠）→ 無截止日 → 已截止（最近截止在前） | ✅ |
| `toggleSaved(id)` | `id: string` | `Promise<boolean>` | 回傳切換後是否收藏 | ✅ |
| `isSaved(id)` | `id: string` | `Promise<boolean>` | | ✅ |
| `getTracking(id)` | `id: string` | `Promise<TrackingItem \| null>` | 申請進度與備註（敏感，只存本機）；未收藏 = null | ✅ |
| `updateTracking(id, patch)` | `id`, `Partial<Pick<TrackingItem,'status'\|'note'>>` | `Promise<void>` | 只在已收藏的公告提供；取消收藏會一併刪除進度 | ✅ |

### 5.6 自帶 AI（選用）

| 函式 | 參數 | 回傳 | 說明 | 狀態 |
|---|---|---|---|---|
| `getAiSettings()` | — | `Promise<AiSettings>` | 預設 `{enabled:false, provider:'gemini', model: DEFAULT_AI_MODEL}` | ✅ |
| `saveAiSettings(s)` | `AiSettings` | `Promise<void>` | model 空白時用預設 | ✅ |
| `setApiKey(key)` | `string` | `Promise<void>` | 存入 expo-secure-store；格式明顯錯誤會丟出錯誤（訊息可直接顯示） | ✅ |
| `hasApiKey()` | — | `Promise<boolean>` | UI 不可讀回 key 原文 | ✅ |
| `deleteApiKey()` | — | `Promise<void>` | | ✅ |
| `previewAiPayload()` | — | `Promise<AiPayloadPreview>` | **送出前必須先顯示給使用者確認**；`blocked_reasons` 非空時要顯示原因並停用送出按鈕 | ✅ |
| `analyzeNeeds()` | — | `Promise<AiDerivedFilters>` | 只送 nonSensitive 白名單；結果存 `profile.aiFilters`；約 5–30 秒，需顯示載入中；失敗丟出繁中錯誤訊息（可直接顯示） | ✅ |
| `clearAiFilters()` | — | `Promise<void>` | 刪除 AI 篩選條件（不刪 key） | ✅ |

常數：`DEFAULT_AI_MODEL`（`gemini-3.5-flash-lite`）、`AI_PRIVACY_NOTICE`（隱私提醒全文）。
`AiDerivedFilters.stale === true` 代表分析後使用者又改了非敏感需求，UI 可提示「建議重新分析」。
自帶 AI 需要網路，Expo Go 可測試。

**AI 呼叫的重試與備用模型（`analyzeNeeds`、`askAboutAnnouncement` 共用）**：429、500、502、503、504、逾時（30 秒）、網路失敗 →
同一模型自動重試 2 次（間隔 2、4 秒）；仍失敗 → 自動改用備用模型 `gemini-3.5-flash-lite`（主模型就是它時改用 `gemini-3.8-flash`），再試最多 3 次。
401／403／400（key 問題）不重試、不換模型，直接提示更換 key。兩個函式都多一個選項 `{ onProgress?: (p: AiProgress) => void }`，
重試或換模型前會呼叫 `onProgress`（`p.kind` = `'retrying'` | `'fallback'`，`p.message` 是可直接顯示的「AI 忙碌中，重試中…」／「AI 忙碌中，改用備用模型重試…」）。
逾時（「AI 回應太久（超過 30 秒）」）與網路失敗（「網路連線失敗，請確認手機網路後再試」）訊息不同。`analyzeNeeds` 結果的 `model` 欄位是實際成功的模型。

### 5.6.1 問 AI：這則公告適合我嗎？（公告詳情頁，Codex 做按鈕與結果畫面）

隱私（硬性）：送出的只有「這則公告的公開內容」＋「你的興趣、目標、偏好」。**不送**成績、經濟條件、特殊身分、姓名、學號、申請紀錄，
也**不送**本機資格比對結果（`verdict`、推薦原因、`checks`，因為那是由敏感資料推出來的）。回答只存在本機。

| 函式 | 參數 | 回傳 | 說明 |
|---|---|---|---|
| `getAiStatus()` | — | `Promise<AiStatus>` `{ enabled, has_key, ready }` | `ready=false` → 按鈕點下去先導向 AI 設定（`/ai`），不要直接呼叫 |
| `previewAdvicePayload(announcementId)` | `string` | `Promise<AiPayloadPreview>` | **送出前必須先顯示**：`fields`（公告標題、摘要、截止、獎金、需繳文件、公告的申請條件；你的興趣、目標、偏好）與 `notice`。`blocked_reasons` 非空（沒填興趣／目標／偏好，或內容疑似含敏感字詞）時要顯示原因、停用送出，並引導到個人中心 |
| `askAboutAnnouncement(id, { refresh? })` | `string`, `{refresh?: boolean}` | `Promise<AnnouncementAdvice>` | 使用者確認後才呼叫。已問過就直接回傳本機的回答，**不會再呼叫 AI**（含已過期的，`stale=true`）；`refresh:true` 才重新問。約 1–10 秒，需顯示載入中。失敗丟出繁中錯誤訊息（key 無效／額度用完／逾時／服務暫時無法使用，可直接顯示） |
| `getAnnouncementAdvice(id)` | `string` | `Promise<AnnouncementAdvice \| null>` | 讀取已存的回答（沒問過 = null）。`stale=true` = 公告內容或你的興趣／目標／偏好改過了，要提示「資料已更新，建議重新詢問」（不會自動呼叫） |
| `clearAnnouncementAdvice(id?)` | `string?` | `Promise<void>` | 刪除某則或全部回答（清除全部資料時會一併刪除） |

Hooks：`useAnnouncementAdvice(id)`、`useAiStatus()`（`{ data, loading, error, reload }`）。常數：`ADVICE_REMINDER`、`LABELS.adviceFit`。

`AnnouncementAdvice`（固定欄位）：
- `fit`: `'good' | 'maybe' | 'poor'`，顯示用 `LABELS.adviceFit[fit]`（適合／可能適合／不太適合）＋ `fit_reason`（一句理由）。**這不是資格判定**，只看興趣、目標、偏好與公告性質，畫面上請與「資格比對」分開呈現。
- `goal_relevance`：跟你目標的關聯。
- `preparation`：`documents`（要準備的文件）、`steps`（申請步驟）、`deadline_note`；都只整理公告寫明的內容，沒寫就是空陣列。
- `reminder`：固定提醒文字（不是 AI 產生）：資格請以本機比對結果和原始公告為準——**畫面必須顯示**。
- `generated_at`、`model`、`stale`。

建議流程：詳情頁按鈕「問 AI：這個適合我嗎？」→ `getAiStatus()`（未就緒 → AI 設定）→ 顯示 `previewAdvicePayload` 預覽並確認 → `askAboutAnnouncement` → 顯示結果；之後進詳情頁用 `useAnnouncementAdvice` 直接顯示已存的回答與「重新詢問」。
Gemini 免費方案的輸入可能被用於改進產品，`notice` 已包含，需完整顯示。

### 5.7 通知與常數

| 函式 | 參數 | 回傳 | 說明 | 狀態 |
|---|---|---|---|---|
| `getNotificationSettings()` | — | `Promise<NotificationSettings>` | 預設 `{ enabled:false, remind_days_before:[3,1], saved_only:true }`（`saved_only` 目前固定只提醒已收藏的，欄位保留） | ✅ |
| `saveNotificationSettings(s)` | `NotificationSettings` | `Promise<{ permissionGranted: boolean }>` | 啟用時會請求系統通知權限；沒拿到權限就不會啟用（`permissionGranted=false`，UI 要提示去系統設定開啟）。成功後自動重新排程截止提醒 | ✅ |
| `sendTestNotification()` | — | `Promise<{ permissionGranted: boolean }>` | 5 秒後出現一則測試通知，給設定畫面的「傳送測試通知」按鈕 | ✅ |
| `getScheduledReminders()` | — | `Promise<{identifier,title,fire_at}[]>` | 目前排程中的截止提醒（除錯／設定畫面顯示「已排程 N 則」） | ✅ |
| `onNotificationTap(handler)` | `(NotificationTarget)=>void` | 取消訂閱函式 | 根 `_layout.tsx` 已處理（機會公告 → `/announcement/<id>`；一般公告 → 開啟原始網頁），畫面不需要呼叫 | ✅ |

**截止提醒規則**（本機通知，不需網路、不經過任何伺服器）：已收藏且有截止時間的公告，在截止前 3 天與 1 天的**早上 9:00** 提醒
（可由 `remind_days_before` 調整）；若這兩個時間都已過，改在截止前 3 小時提醒一次。收藏、取消收藏、改設定、清除資料後會自動重新排程。
Android 13 以上要使用者同意通知權限；不同意就不提醒。
| `getOptions()` | — | `{ colleges: string[]; departments: {college, name}[]; interests: string[] }` | 表單選項（同步）。目前由公告資料整理而來；大葉完整系所清單整理後補上 | 🟡 |
| `LABELS` | — | 物件常數 | 類別、Goal、EconomicStatus、Identity、Urgency、Verdict 的中文名稱 | ✅ |

### 5.8 React hooks（建議畫面使用）

資料變動（儲存個人資料、收藏、更新公告）後，hooks 會自動重新整理。

| Hook | 回傳 | 狀態 |
|---|---|---|
| `useRecommendations(options?)` | `{ data: Recommendation[]; loading: boolean; error: string \| null; reload(): void }` | ✅ |
| `useRecommendation(id)` | `{ data: Recommendation \| null; loading; error; reload }` | ✅ |
| `useUpcomingDeadlines(days?)` | 同上，`data: Recommendation[]` | ✅ |
| `useSaved()` | 同上，`data: Recommendation[]` | ✅ |
| `useProfile()` | `{ data: Profile \| null; loading; error; reload }` | ✅ |
| `useFeedInfo()` | `{ data: FeedInfo \| null; loading; error; reload }` | ✅ |
| `useTracking(id)` | `{ data: TrackingItem \| null; loading; error; reload }` | ✅ |
| `useNow(intervalMs = 60000)` | `Date`，每 intervalMs 更新；列表畫面共用一個 now 重算倒數 | ✅ |
| `useCountdown(deadline_at)` | `Countdown`，每分鐘自動更新 | ✅ |
| `useUnitStates()` | `{ data: UnitState[]; loading; error; reload }` | ✅ |
| `useUnitFeed(options?)` | `{ data: UnitFeedItem[]; loading; error; reload }` | ✅ |
| `useNotificationSettings()` | `{ data: NotificationSettings \| null; loading; error; reload }` | ✅ |

### 5.8.1 追蹤單位（像時間軸，Codex 呼叫這一組）

追蹤處室或系所，動態牆依時間顯示它們的公告。**追蹤清單、通知開關、已讀紀錄只存在手機本機，屬於隱私資料，不會上傳。**
一般公告只有標題、日期、連結（沒有送 AI）；機會類公告（`announcement_id` 不為 null）才有符合狀態與推薦理由。
**追蹤與推薦互補**：沒追蹤的單位發出的機會公告，只要符合條件仍然出現在首頁推薦（`getRecommendations` 不受追蹤影響）。

目前內建 8 個單位：學務處、教務處、研發處、國際處（都來自一般行政公告）與資工、企管、資管、會計資訊系（各系所公告）。資料範圍 2026-08-01 起，共 155 則貼文。

| 函式 | 參數 | 回傳 | 說明 |
|---|---|---|---|
| `getUnits()` | — | `FollowableUnit[]`（同步） | 單位清單 `{id, name, short_name, kind: 'office'\|'department'}` |
| `getUnitStates()` | — | `Promise<UnitState[]>` | 每個單位 + `followed`、`notify`、`post_count`、`latest_post_at`。單位列表畫面用 |
| `followUnit(unitId)` | `string` | `Promise<void>` | 追蹤。追蹤當下既有的公告視為已讀，不會一次通知一堆 |
| `unfollowUnit(unitId)` | `string` | `Promise<void>` | 取消追蹤（該單位的通知一併關閉） |
| `setUnitNotify(unitId, on)` | `string`, `boolean` | `Promise<{ permissionGranted }>` | 單位新公告通知開關（每個單位獨立，預設關）。需先追蹤。開啟時若通知尚未啟用會請求權限並一併啟用；權限被拒絕時回傳 `permissionGranted:false`、不會開啟 |
| `getUnitFeed(options?)` | `{ unit_id?, opportunities_only?, limit? }` | `Promise<UnitFeedItem[]>` | 動態牆：預設 = 所有**追蹤中**單位，由新到舊。`unit_id` 可指定單一單位（單位頁；未追蹤也能看）。沒追蹤任何單位時回傳 `[]`，UI 請引導使用者去追蹤 |
| `markUnitPostsSeen(unitId?)` | `string?` | `Promise<void>` | 進入動態牆或單位頁後呼叫，清除「新」標記 |

`UnitFeedItem = { post: UnitPost, unit: FollowableUnit, is_new: boolean, recommendation: Recommendation | null }`。
`UnitPost = { id, unit_id, title, published_at, url, announcement_id: string | null }`。

動態牆畫面規則：
1. 一般公告（`recommendation === null`）：顯示單位簡稱、標題、日期；點擊用外部瀏覽器開啟 `post.url`（原始公告）。
2. 機會類公告（`recommendation` 不為 null）：顯示符合狀態（`match.verdict`）、`match.reason_summary`、倒數（`match.countdown`），點擊進公告詳情 `/announcement/<announcement_id>`；可直接收藏（`toggleSaved`）。
3. `is_new` 為 true 的貼文標示「新」。
4. 單位通知開關放在單位列表或單位頁，用 `setUnitNotify`；被拒絕權限時提示「請到手機系統設定開啟葉知的通知」。

**新公告通知的限制（如實標示）**：通知是在「公告資料更新後發現新貼文」時發出。目前 App 使用內建資料，**更新機制（靜態 JSON 下載）尚未做**，
所以現在只有發布新版 App 或之後接上下載更新時，才會有新公告通知；截止提醒不受影響。簡報請標示「新公告通知：規劃中（資料更新機制完成後啟用）」。

### 5.9 示範條件（Demo）

**12/18 起 App 只使用真實公告**：內建資料 = 真實公告（`core/data/bundled-feed.json`），已移除模擬公告（`announcements.mock.json` 已刪除），
`FeedInfo.mock_count` 恆為 0、`Announcement.is_mock` 恆為 false（欄位保留為格式相容，UI 的「模擬」標示不會再出現）。
真實開放中的機會只有 3 則左右，各畫面需要有合理的空狀態文字。

| 函式 | 說明 | 狀態 |
|---|---|---|
| `loadDemoProfile()` | 【Demo 用】把「示範條件」（資訊學院資工系大三、平均 85、想讀研究所、對 AI 與程式設計有興趣、不想面試）寫入本機個人資料。這是示範用的條件，不是真人資料，畫面上要說明；會覆寫目前的個人資料 | ✅ |

Demo 操作入口：個人中心 → 載入示範條件 → 回首頁看推薦（原 `src/app/index.tsx` 驗證頁已由 Codex 的分頁路由取代）。

---

## 6. UI 必須遵守的資料規則

1. `is_mock = true` 的公告必須顯示「模擬」標示。
2. 公告詳情必須提供「查看原始公告」連結（`source.url`）與擷取時間。
3. 公告詳情要能展開原文（`raw_text`、`eligibility.source_text`）供對照。
4. `ai.confidence = 'low'` 或 `ai.issues` 非空時，顯示「AI 解析可能有誤，請以原始公告為準」。
5. 個人中心的敏感／非敏感欄位要分開顯示，敏感區標示「只存在本機、不會送出」。
6. 自帶 AI 送出前，必須顯示 `previewAiPayload()` 的欄位與 `notice`，使用者確認後才呼叫 `analyzeNeeds()`。
7. 不得顯示「完全匿名」等字樣（下載公告仍有連線紀錄）。
8. 追蹤單位與通知設定是隱私資料：畫面要標示「只存在這支手機」，不得加入任何上傳、分享或分析行為；一般公告不得送進 AI。

---

## 7. 變更紀錄

| 日期 | 版本 | 內容 |
|---|---|---|
| 2026-12-16 | 1.0 | 初版 |
| 2026-12-16 | 1.0 | Eligibility 新增選填欄位 `economic_or_identity`（相容舊資料） |
| 2026-12-16 | 1.0 | 唯讀函式、hooks、收藏、個人資料儲存完成；新增 `isSaved`、`loadDemoProfile`；移除手寫 `MOCK_MATCHES`；補充推薦原因規則 |
| 2026-12-16 | 1.1 | 收藏與追蹤：`getTracking`／`updateTracking` 完成、`getSaved` 排序改為未截止 → 無截止日 → 已截止；新增 `useTracking`、`useNow`、`useCountdown`。自帶 AI §5.6 全部完成；`AiPayloadPreview` 新增 `blocked_reasons`、`AiDerivedFilters` 新增選填 `stale`；新增 `clearAiFilters`、`DEFAULT_AI_MODEL`、`AI_PRIVACY_NOTICE` |
| 2026-12-17 | 1.2 | 追蹤單位與動態牆（§5.8.1）：`getUnits`、`getUnitStates`、`followUnit`、`unfollowUnit`、`setUnitNotify`、`getUnitFeed`、`markUnitPostsSeen`、`useUnitStates`、`useUnitFeed`；本機通知（§5.7）：`getNotificationSettings`、`saveNotificationSettings` 完成，新增 `sendTestNotification`、`getScheduledReminders`、`onNotificationTap`、`useNotificationSettings`；新增型別 `FollowableUnit`、`UnitPost`、`UnitState`、`UnitFeedItem`、`UnitFeedOptions` |
| 2026-12-17 | 1.3 | `refreshFeed()` 完成；`RefreshResult` 新增選填 `new_posts`、`updated`；下載後的新貼文會觸發追蹤單位通知 |
| 2026-12-18 | 1.4 | 移除模擬公告（App 只用真實公告）；`loadDemoProfile` 畫面名稱改為「載入示範條件」，需說明為示範條件、非真人資料 |
| 2026-12-18 | 1.5 | 未設定任何資格條件時 verdict 一律 `unknown`、推薦原因改為中性文字；新增同步函式 `isProfileEmpty(profile)` |
| 2026-12-18 | 1.6 | 新增「問 AI：這則公告適合我嗎？」§5.6.1：`getAiStatus`、`previewAdvicePayload`、`askAboutAnnouncement`、`getAnnouncementAdvice`、`clearAnnouncementAdvice`、`useAnnouncementAdvice`、`useAiStatus`、`ADVICE_REMINDER`、`LABELS.adviceFit`；型別 `AnnouncementAdvice`、`AdviceFit`、`AiStatus` |
| 2026-12-18 | 1.7 | AI 呼叫自動重試 2 次＋備用模型；`analyzeNeeds`／`askAboutAnnouncement` 新增選項 `onProgress`；型別 `AiProgress` |
| 2026-12-18 | 1.8 | `amount_twd` 明確定義為單一得獎者最高金額；無可自動判斷條件時的推薦原因文字 |
