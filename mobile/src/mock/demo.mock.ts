/**
 * 【模擬資料】Demo 用的個人檔案與「手寫」媒合結果
 *
 * 負責人：Claude Code
 * 用途：媒合引擎完成前，讓 Codex 可以先串首頁、公告詳情的推薦原因與資格比對畫面。
 * 注意：
 *  - 這裡的 MOCK_MATCHES 是依照 API_CONTRACT.md 規則「人工推算」的範例，不是媒合引擎的執行結果。
 *  - 倒數以 2026-12-16 20:00（台灣時間）為基準手算；正式版由 getCountdown() 即時計算。
 *  - 媒合引擎完成後，畫面請改用 @/core 的函式，不要再直接 import 本檔。
 */
import type { AnnouncementFeed, MatchResult, Profile } from '@/core/types';
import feedJson from './announcements.mock.json';

export const IS_MOCK = true as const;

export const MOCK_FEED = feedJson as AnnouncementFeed;

/** Demo 主線人物（模擬）：資工系大三、想讀研究所、對 AI 有興趣、不想面試 */
export const MOCK_PROFILE: Profile = {
  sensitive: {
    name: null,
    student_id: null,
    economic_status: [],
    identities: [],
    avg_score: 85,
  },
  nonSensitive: {
    college: '資訊學院',
    department: '資訊工程學系',
    degree: 'bachelor',
    grade: 3,
    interests: ['AI', '程式設計'],
    goals: ['graduate_school'],
    preferences: { avoid_interview: true, prefer_online: false, team: 'any' },
    free_text: '',
  },
  aiFilters: null,
  updated_at: '2026-12-16T20:00:00+08:00',
};

export const MOCK_MATCHES: MatchResult[] = [
  {
    announcement_id: 'mock-001',
    verdict: 'eligible',
    score: 92,
    checks: [
      { key: 'college', status: 'met', label: '學院', detail: '限資訊學院；你是資訊學院', sensitive: false },
      { key: 'grade', status: 'met', label: '年級', detail: '限三、四年級；你是三年級', sensitive: false },
      { key: 'degree', status: 'met', label: '學制', detail: '限大學部；你是大學部', sensitive: false },
      { key: 'avg_score', status: 'met', label: '成績', detail: '需平均 80 分以上；你符合', sensitive: true },
    ],
    reasons: [
      { type: 'eligibility', text: '資訊學院' },
      { type: 'eligibility', text: '三年級' },
      { type: 'goal', text: '有升學意願' },
      { type: 'interest', text: '對 AI 有興趣' },
      { type: 'preference', text: '免面試' },
    ],
    reason_summary: '你符合：資訊學院、三年級、有升學意願、對 AI 有興趣',
    warnings: [],
    countdown: { urgency: 'urgent', days_left: 3, hours_left: 93, label: '剩 3 天' },
  },
  {
    announcement_id: 'mock-002',
    verdict: 'eligible',
    score: 88,
    checks: [{ key: 'degree', status: 'met', label: '學制', detail: '限大學部；你是大學部', sensitive: false }],
    reasons: [
      { type: 'interest', text: '對 AI 有興趣' },
      { type: 'interest', text: '對程式設計有興趣' },
      { type: 'goal', text: '有升學意願' },
    ],
    reason_summary: '你符合：大學部、對 AI 有興趣、有升學意願',
    warnings: ['需 2–3 人組隊'],
    countdown: { urgency: 'urgent', days_left: 2, hours_left: 51, label: '剩 2 天' },
  },
  {
    announcement_id: 'mock-003',
    verdict: 'ineligible',
    score: 0,
    checks: [
      { key: 'economic_status', status: 'not_met', label: '經濟條件', detail: '限低收入戶、中低收入戶；你未具備', sensitive: true },
    ],
    reasons: [],
    reason_summary: '不符合：經濟條件',
    warnings: [],
    countdown: { urgency: 'normal', days_left: 22, hours_left: 549, label: '剩 22 天' },
  },
  {
    announcement_id: 'mock-004',
    verdict: 'likely',
    score: 80,
    checks: [
      { key: 'grade', status: 'met', label: '年級', detail: '限二、三年級；你是三年級', sensitive: false },
      { key: 'degree', status: 'met', label: '學制', detail: '限大學部；你是大學部', sensitive: false },
      { key: 'other', status: 'manual', label: '其他條件', detail: '需經指導教授同意', sensitive: false },
    ],
    reasons: [
      { type: 'eligibility', text: '三年級' },
      { type: 'goal', text: '有升學意願' },
      { type: 'interest', text: '對 AI 有興趣' },
    ],
    reason_summary: '你符合：三年級、有升學意願、對 AI 有興趣（另有 1 項需自行確認）',
    warnings: [],
    countdown: { urgency: 'normal', days_left: 29, hours_left: 717, label: '剩 29 天' },
  },
  {
    announcement_id: 'mock-005',
    verdict: 'eligible',
    score: 60,
    checks: [
      { key: 'college', status: 'met', label: '學院', detail: '限工學院、資訊學院；你是資訊學院', sensitive: false },
      { key: 'grade', status: 'met', label: '年級', detail: '限三、四年級；你是三年級', sensitive: false },
      { key: 'degree', status: 'met', label: '學制', detail: '限大學部；你是大學部', sensitive: false },
    ],
    reasons: [
      { type: 'eligibility', text: '資訊學院' },
      { type: 'eligibility', text: '三年級' },
      { type: 'interest', text: '對程式設計有興趣' },
    ],
    reason_summary: '你符合：資訊學院、三年級、對程式設計有興趣',
    warnings: ['需要面試（你設定了不想面試）'],
    countdown: { urgency: 'soon', days_left: 5, hours_left: 136, label: '剩 5 天' },
  },
  {
    announcement_id: 'mock-006',
    verdict: 'ineligible',
    score: 0,
    checks: [
      { key: 'identities', status: 'not_met', label: '特殊身分', detail: '限原住民身分；你未具備', sensitive: true },
      { key: 'avg_score', status: 'met', label: '成績', detail: '需平均 70 分以上；你符合', sensitive: true },
    ],
    reasons: [],
    reason_summary: '不符合：特殊身分',
    warnings: [],
    countdown: { urgency: 'normal', days_left: 14, hours_left: 357, label: '剩 14 天' },
  },
  {
    announcement_id: 'mock-007',
    verdict: 'eligible',
    score: 0,
    checks: [],
    reasons: [{ type: 'interest', text: '對 AI 有興趣' }],
    reason_summary: '已截止',
    warnings: ['已超過報名截止時間'],
    countdown: { urgency: 'expired', days_left: -2, hours_left: -45, label: '已截止' },
  },
  {
    announcement_id: 'mock-008',
    verdict: 'ineligible',
    score: 0,
    checks: [{ key: 'college', status: 'not_met', label: '學院', detail: '限設計學院；你是資訊學院', sensitive: false }],
    reasons: [],
    reason_summary: '不符合：學院',
    warnings: ['公告未寫明截止日，請查看原始公告'],
    countdown: { urgency: 'none', days_left: null, hours_left: null, label: '無截止日' },
  },
];
