/**
 * 中文顯示名稱（UI 請用這裡的對照，不要自己寫）
 * 負責人：Claude Code
 */
import type { Category, CheckStatus, Degree, EconomicStatus, EligibilityVerdict, Goal, Identity, TrackingStatus, Urgency } from './types';

export const LABELS = {
  category: {
    scholarship: '獎助學金',
    competition: '競賽',
    internship: '實習',
    research: '研究計畫',
    activity: '活動',
    other: '其他',
  } satisfies Record<Category, string>,
  degree: {
    bachelor: '大學部',
    master: '碩士班',
    phd: '博士班',
  } satisfies Record<Degree, string>,
  goal: {
    graduate_school: '升學（研究所）',
    employment: '就業',
    startup: '創業',
    study_abroad: '出國交流',
    certificate: '考取證照',
    earn_money: '爭取獎助金',
  } satisfies Record<Goal, string>,
  /** 推薦原因用的句子 */
  goalReason: {
    graduate_school: '有升學意願',
    employment: '想累積就業經驗',
    startup: '對創業有興趣',
    study_abroad: '想出國交流',
    certificate: '想考取證照',
    earn_money: '想爭取獎助金',
  } satisfies Record<Goal, string>,
  economicStatus: {
    low_income: '低收入戶',
    mid_low_income: '中低收入戶',
    hardship: '其他經濟困難',
  } satisfies Record<EconomicStatus, string>,
  identity: {
    indigenous: '原住民',
    disabled: '身心障礙學生',
    disabled_parent: '身心障礙人士子女',
    new_resident_child: '新住民子女',
    single_parent_family: '單親家庭',
    international: '境外生',
    overseas_chinese: '僑生／港澳生',
  } satisfies Record<Identity, string>,
  urgency: {
    expired: '已截止',
    urgent: '3 天內截止',
    soon: '7 天內截止',
    normal: '尚有時間',
    none: '無截止日',
  } satisfies Record<Urgency, string>,
  /** 「問 AI」的適合度 */
  adviceFit: {
    good: '適合',
    maybe: '可能適合',
    poor: '不太適合',
  } satisfies Record<'good' | 'maybe' | 'poor', string>,
  verdict: {
    eligible: '符合資格',
    likely: '可能符合',
    unknown: '資料不足',
    ineligible: '不符合',
  } satisfies Record<EligibilityVerdict, string>,
  checkStatus: {
    met: '符合',
    not_met: '不符合',
    unknown: '未填寫',
    manual: '需自行確認',
  } satisfies Record<CheckStatus, string>,
  trackingStatus: {
    saved: '已收藏',
    preparing: '準備中',
    submitted: '已送出',
    result: '已公布結果',
  } satisfies Record<TrackingStatus, string>,
} as const;

const CN_NUM = ['零', '一', '二', '三', '四', '五', '六', '七'];

/** 3 → 「三年級」 */
export function gradeLabel(grade: number): string {
  return `${CN_NUM[grade] ?? grade}年級`;
}
