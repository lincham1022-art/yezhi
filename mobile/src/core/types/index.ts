/**
 * 葉知 — 共用型別定義
 *
 * 負責人：Claude Code（Codex 只讀；需要修改請寫在 DEVELOPMENT.md「變更請求」）
 * 規格說明：見專案根目錄 API_CONTRACT.md。本檔與 API_CONTRACT.md 不一致時，以 API_CONTRACT.md 為準並回報。
 * 版本：schema 1.0（2026-12-16）
 */

// ─────────────────────────────────────────────
// 1. 公告（公開資料，由 Python + AI 解析後以靜態 JSON 發布）
// ─────────────────────────────────────────────

export type Category =
  | 'scholarship' // 獎學金、助學金、獎勵金
  | 'competition' // 競賽
  | 'internship' // 實習、工讀
  | 'research' // 研究計畫、專題
  | 'activity' // 講座、工作坊、營隊等活動
  | 'other';

export type Degree = 'bachelor' | 'master' | 'phd';

/** 經濟狀況（敏感） */
export type EconomicStatus =
  | 'low_income' // 低收入戶
  | 'mid_low_income' // 中低收入戶
  | 'hardship'; // 家庭突遭變故、清寒等其他經濟困難（需檢附證明者）

/** 特殊身分（敏感） */
export type Identity =
  | 'indigenous' // 原住民
  | 'disabled' // 身心障礙學生
  | 'disabled_parent' // 身心障礙人士子女
  | 'new_resident_child' // 新住民子女
  | 'single_parent_family' // 單親家庭
  | 'international' // 境外生／外籍生
  | 'overseas_chinese'; // 僑生、港澳生

/** 申請條件（結構化）。每個欄位 null 代表「不限」或「公告未提及」。 */
export interface Eligibility {
  /** 限定科系（使用公告原文中的系名）。null = 不限系 */
  departments: string[] | null;
  /** 限定學院。null = 不限 */
  colleges: string[] | null;
  /** 限定年級（1–4；碩士 1–2）。null = 不限 */
  grades: number[] | null;
  /** 限定學制。null = 不限 */
  degrees: Degree[] | null;
  /** 最低學業平均（百分制）。null = 無成績門檻 */
  min_avg_score: number | null;
  /** 須具備其中之一的經濟狀況。null = 無經濟條件 */
  economic_status: EconomicStatus[] | null;
  /** 須具備其中之一的特殊身分。null = 無身分條件 */
  identities: Identity[] | null;
  /**
   * true = 經濟狀況與特殊身分「擇一」即可（例如「具學雜費減免資格者：低收入戶、身心障礙、原住民…」）。
   * 未提供或 false = 兩者都要符合。
   */
  economic_or_identity?: boolean;
  /** 無法結構化的條件（例如「操行成績 80 分以上」），App 一律顯示為「需自行確認」 */
  other_conditions: string[];
  /** 公告原文中的資格段落（原文對照用） */
  source_text: string | null;
}

export interface Requirements {
  /** 是否需要面試。null = 公告未提及 */
  interview: boolean | null;
  /** 是否為線上進行／線上繳件。null = 未提及 */
  online: boolean | null;
  /** 組隊人數限制。null = 未提及或個人 */
  team_size: { min: number | null; max: number | null } | null;
  /** 需繳交的文件 */
  documents: string[];
}

export interface Benefit {
  /** 最高可得金額（新台幣，整數）。無法確定則 null */
  amount_twd: number | null;
  /** 金額或獎項的原文描述，例如「第一名每組 8,000 元」 */
  text: string | null;
}

export interface Attachment {
  type: 'pdf' | 'image' | 'doc' | 'other';
  url: string;
  name: string | null;
  /** 此附件是否已被 AI 解析 */
  parsed: boolean;
}

export interface AnnouncementSource {
  /** 原始公告網址 */
  url: string;
  /** 來源網站名稱，例如「大葉大學校園公告」 */
  site: string;
  /** 發布單位，例如「學生事務處」 */
  publisher: string | null;
  /** 公告發布日期 YYYY-MM-DD */
  published_at: string | null;
  /** 擷取時間 ISO 8601（含時區） */
  fetched_at: string;
}

export interface AiParseInfo {
  /** 使用的模型，例如 "gemini-2.5-flash"；人工整理則為 "manual" */
  model: string;
  /** 解析時間 ISO 8601 */
  parsed_at: string;
  /** 解析信心 */
  confidence: 'high' | 'medium' | 'low';
  /** 解析時發現的問題（如實記錄，例如「海報圖片文字模糊，截止時間無法確認」） */
  issues: string[];
}

export interface Announcement {
  /** 唯一 ID。真實資料：`<來源代碼>-<原站ID>`，例如 "dyu-bulletin-79708"；模擬資料一律以 "mock-" 開頭 */
  id: string;
  /** 是否為模擬資料。true 時 UI 必須顯示「模擬」標示 */
  is_mock: boolean;
  title: string;
  category: Category;
  /** AI 摘要（約 60–120 字，繁體中文） */
  summary: string;
  /** 重點條列（3–5 點） */
  highlights: string[];
  /** 興趣標籤，用於媒合，例如 ["AI", "程式設計"] */
  tags: string[];
  /** 截止時間 ISO 8601（台灣時間 +08:00）。無截止或無法確定則 null */
  deadline_at: string | null;
  /** 截止時間原文描述，例如「即日起至 12/18（五）23:00 止」 */
  deadline_text: string | null;
  /** 開始申請時間 ISO 8601，未提及則 null */
  starts_at: string | null;
  benefit: Benefit;
  eligibility: Eligibility;
  requirements: Requirements;
  /** 適合的目標，用於媒合（例如競賽、研究計畫通常有利升學） */
  goal_tags: Goal[];
  attachments: Attachment[];
  source: AnnouncementSource;
  /** 聯絡方式原文 */
  contact: string | null;
  ai: AiParseInfo;
  /** 公告原文（純文字，含附件擷取文字），供原文對照 */
  raw_text: string;
  /** 內容雜湊，用於偵測更新 */
  content_hash: string;
  /** 版本號：同一公告內容有變動時 +1 */
  revision: number;
  /** 與上一版相比的重要異動說明（例如「截止日延長至 12/25」）。首版為 [] */
  changes: string[];
}

/** 靜態 JSON 檔的最外層格式 */
export interface AnnouncementFeed {
  schema_version: '1.0';
  /** 產生時間 ISO 8601 */
  generated_at: string;
  /** 整份檔案是否為模擬資料 */
  is_mock: boolean;
  /** 資料說明 */
  note: string;
  announcements: Announcement[];
}

// ─────────────────────────────────────────────
// 2. 個人資料（只存在手機本機）
// ─────────────────────────────────────────────

/**
 * 敏感條件：只用本機表單設定、只在本機使用，
 * 永遠不送給任何 AI API 或伺服器。
 */
export interface SensitiveProfile {
  name: string | null;
  student_id: string | null;
  /** null = 尚未填寫（比對結果為 unknown）；[] = 皆不具備 */
  economic_status: EconomicStatus[] | null;
  /** null = 尚未填寫；[] = 皆不具備 */
  identities: Identity[] | null;
  /** 上學期學業平均（百分制）；null = 尚未填寫 */
  avg_score: number | null;
}

export type Goal =
  | 'graduate_school' // 升學（研究所）
  | 'employment' // 就業
  | 'startup' // 創業
  | 'study_abroad' // 出國交換、留學
  | 'certificate' // 考取證照
  | 'earn_money'; // 賺取獎助金、減輕經濟負擔

/**
 * 非敏感需求：可在使用者啟用自帶 AI 並確認送出欄位後，送給 AI 分析。
 */
export interface NonSensitiveProfile {
  college: string | null;
  department: string | null;
  degree: Degree | null;
  grade: number | null;
  interests: string[];
  goals: Goal[];
  preferences: {
    /** 不想面試 */
    avoid_interview: boolean;
    /** 偏好線上活動 */
    prefer_online: boolean;
    /** 組隊偏好 */
    team: 'solo' | 'team' | 'any';
  };
  /** 自由描述（只在自帶 AI 分析時使用，例如「想累積 AI 實作經驗，準備推甄」） */
  free_text: string;
}

/** 自帶 AI 分析非敏感需求後產生的篩選條件（存本機） */
export interface AiDerivedFilters {
  generated_at: string;
  provider: AiProvider;
  model: string;
  /** 補充的興趣標籤 */
  interest_tags: string[];
  /** 加分的公告類別 */
  boost_categories: Category[];
  /** 關鍵字 */
  keywords: string[];
  /** 給使用者看的分析說明 */
  explanation: string;
  /** true = 分析後使用者又修改了非敏感需求，建議重新分析 */
  stale?: boolean;
}

export interface Profile {
  sensitive: SensitiveProfile;
  nonSensitive: NonSensitiveProfile;
  aiFilters: AiDerivedFilters | null;
  /** 最後更新時間 ISO 8601；尚未設定過則 null */
  updated_at: string | null;
}

// ─────────────────────────────────────────────
// 3. 媒合結果（本機規則比對，不需 LLM）
// ─────────────────────────────────────────────

export type CriterionKey =
  | 'department'
  | 'college'
  | 'grade'
  | 'degree'
  | 'avg_score'
  | 'economic_status'
  | 'identities'
  | 'other';

export type CheckStatus =
  | 'met' // 符合
  | 'not_met' // 不符合
  | 'unknown' // 使用者尚未填寫相關資料
  | 'manual'; // 無法自動判斷，需自行確認

export interface CriterionCheck {
  key: CriterionKey;
  status: CheckStatus;
  /** 條件名稱，例如「科系」 */
  label: string;
  /** 說明，例如「限資訊工程學系；你是資訊工程學系」 */
  detail: string;
  /** 是否涉及敏感資料（UI 可加鎖頭圖示說明「僅在本機比對」） */
  sensitive: boolean;
}

export type EligibilityVerdict =
  | 'eligible' // 所有結構化條件皆符合，且無需自行確認的條件
  | 'likely' // 結構化條件皆符合，但有需自行確認的條件
  | 'unknown' // 有條件因資料未填而無法判斷
  | 'ineligible'; // 至少一項條件不符合

export type ReasonType = 'eligibility' | 'interest' | 'goal' | 'preference' | 'benefit' | 'deadline';

export interface MatchReason {
  type: ReasonType;
  /** 單點原因，例如「資工系」「有升學意願」「對 AI 有興趣」 */
  text: string;
}

export type Urgency =
  | 'expired' // 已截止
  | 'urgent' // 3 天內（含）
  | 'soon' // 7 天內（含）
  | 'normal' // 超過 7 天
  | 'none'; // 無截止日

export interface Countdown {
  urgency: Urgency;
  /** 剩餘天數（無條件捨去）；無截止日為 null；已截止為負數 */
  days_left: number | null;
  /** 剩餘小時（無條件捨去）；無截止日為 null */
  hours_left: number | null;
  /** 顯示用文字，例如「剩 2 天」「剩 5 小時」「已截止」「無截止日」 */
  label: string;
}

export interface MatchResult {
  announcement_id: string;
  verdict: EligibilityVerdict;
  /** 推薦分數 0–100（越高越推薦）；ineligible 一律 0 */
  score: number;
  checks: CriterionCheck[];
  reasons: MatchReason[];
  /** 一句話推薦原因，例如「你符合：資工系、三年級、有升學意願」 */
  reason_summary: string;
  /** 提醒事項，例如「需要面試，你設定了不想面試」 */
  warnings: string[];
  countdown: Countdown;
}

/** 前端顯示用：公告 + 媒合結果 */
export interface Recommendation {
  announcement: Announcement;
  match: MatchResult;
  saved: boolean;
}

// ─────────────────────────────────────────────
// 4. 收藏與追蹤（本機，申請紀錄屬敏感資料）
// ─────────────────────────────────────────────

export type TrackingStatus = 'saved' | 'preparing' | 'submitted' | 'result';

export interface TrackingItem {
  announcement_id: string;
  saved_at: string;
  status: TrackingStatus;
  /** 個人備註（敏感，不送出） */
  note: string;
}

// ─────────────────────────────────────────────
// 5. 資料更新、AI 設定、通知
// ─────────────────────────────────────────────

export interface FeedInfo {
  /** 目前使用的資料來源 */
  source: 'bundled' | 'remote';
  generated_at: string;
  /** 最後一次檢查更新的時間；從未檢查為 null */
  last_checked_at: string | null;
  total: number;
  mock_count: number;
}

export interface RefreshResult {
  ok: boolean;
  /** 新增的公告 ID */
  added: string[];
  /** 內容有變動的公告 ID */
  changed: string[];
  /** 失敗原因（ok=false 時） */
  error: string | null;
  /** 追蹤單位的新貼文數（已依通知開關發出通知者另計） */
  new_posts?: number;
  /** 本次是否真的有套用新資料（false = 內容沒有比目前新） */
  updated?: boolean;
}

export type AiProvider = 'gemini';

export interface AiSettings {
  enabled: boolean;
  provider: AiProvider;
  model: string;
}

/** 送出前給使用者確認的內容 */
export interface AiPayloadPreview {
  /** 將送出的欄位（中文名稱 → 值），只會包含非敏感欄位 */
  fields: { label: string; value: string }[];
  /** 隱私提醒文字（例如免費方案輸入可能被用於改進模型） */
  notice: string;
  /** 擋下送出的原因（例如自由描述疑似含有成績、經濟狀況）。非空時 analyzeNeeds() 會拒絕送出 */
  blocked_reasons: string[];
}

export interface NotificationSettings {
  enabled: boolean;
  /** 截止前幾天提醒，例如 [3, 1] */
  remind_days_before: number[];
  /** 只提醒已收藏的公告 */
  saved_only: boolean;
}

export interface SearchFilters {
  categories?: Category[];
  /** 只顯示符合或可能符合的 */
  eligible_only?: boolean;
  /** 隱藏已截止 */
  hide_expired?: boolean;
  /** 隱藏模擬資料 */
  hide_mock?: boolean;
}

// ─────────────────────────────────────────────
// 6. 追蹤單位與動態牆（追蹤清單與通知設定只存本機，屬隱私資料，不上傳）
// ─────────────────────────────────────────────

export type UnitKind = 'office' | 'department';

/** 可追蹤的單位（處室或系所）。id 固定不變，使用者的追蹤設定以 id 儲存。 */
export interface FollowableUnit {
  id: string;
  /** 全名，例如「學生事務處」 */
  name: string;
  /** 簡稱，例如「學務處」 */
  short_name: string;
  kind: UnitKind;
}

/** 單位發布的一則公告（一般公告只有標題、日期、連結，不做 AI 解析） */
export interface UnitPost {
  /** 與公告 ID 相同格式，例如 "dyu-bulletin-84662" */
  id: string;
  unit_id: string;
  title: string;
  /** YYYY-MM-DD */
  published_at: string;
  /** 原始公告連結 */
  url: string;
  /** 不為 null = 這是經過 AI 解析的機會類公告，可用 getRecommendation(announcement_id) 取得詳情 */
  announcement_id: string | null;
}

/** 單位清單與目前追蹤狀態 */
export interface UnitState {
  unit: FollowableUnit;
  followed: boolean;
  /** 這個單位有新公告時是否通知（只有已追蹤才有意義） */
  notify: boolean;
  /** 資料範圍內的公告數 */
  post_count: number;
  /** 最新公告日期；沒有公告為 null */
  latest_post_at: string | null;
}

/** 動態牆的一則（追蹤單位的公告，依時間由新到舊） */
export interface UnitFeedItem {
  post: UnitPost;
  unit: FollowableUnit;
  /** 追蹤後才出現、尚未看過的公告 */
  is_new: boolean;
  /** 機會類公告才有：符合狀態、推薦原因、倒數、收藏狀態；一般公告為 null */
  recommendation: Recommendation | null;
}

export interface UnitFeedOptions {
  /** 只看某個單位；省略 = 所有追蹤中的單位 */
  unit_id?: string;
  /** 只顯示機會類公告 */
  opportunities_only?: boolean;
  limit?: number;
}

export interface UnitsFeed {
  schema_version: '1.0';
  generated_at: string;
  units: (FollowableUnit & { source: { pool_ID: number; org_ID: string | null } })[];
  posts: UnitPost[];
}

// ─────────────────────────────────────────────
// 7. 問 AI：這則公告適合我嗎？（選用，自帶 AI key）
// ─────────────────────────────────────────────

export type AdviceFit = 'good' | 'maybe' | 'poor';

/** AI 對單一公告的建議。只根據公告公開內容與使用者的非敏感需求（興趣、目標、偏好），存在本機。 */
export interface AnnouncementAdvice {
  announcement_id: string;
  /** 適合度（只看興趣、目標、偏好與公告性質，不是資格判定） */
  fit: AdviceFit;
  /** 一句話理由 */
  fit_reason: string;
  /** 跟你目標的關聯，例如「可以當研究所推甄的作品」 */
  goal_relevance: string;
  preparation: {
    /** 需要準備的文件（來自公告） */
    documents: string[];
    /** 申請步驟（來自公告） */
    steps: string[];
    /** 截止日提醒，例如「12/18 23:00 前要繳交」 */
    deadline_note: string;
  };
  /** 固定提醒文字（不是 AI 產生）：資格請以本機比對結果和原始公告為準 */
  reminder: string;
  generated_at: string;
  model: string;
  /** 產生時的輸入指紋（公告內容＋使用者非敏感需求），用來判斷是否過期 */
  input_digest: string;
  /** true = 公告內容或你的需求改過了，這份建議可能不準，建議重新詢問 */
  stale: boolean;
}

export interface AiStatus {
  enabled: boolean;
  has_key: boolean;
  /** enabled && has_key；false 時 UI 引導使用者到 AI 設定 */
  ready: boolean;
}
