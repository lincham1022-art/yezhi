/**
 * 問 AI：這則公告適合我嗎？（純邏輯，可在電腦上測試）負責人：Claude Code
 *
 * 隱私硬性規則：
 *  - 送出的只有「公告的公開內容」＋「使用者的非敏感需求：興趣、目標、偏好」。
 *  - 不讀取 SensitiveProfile；也不送本機資格比對結果（verdict、reasons、checks），因為那是由敏感資料推出來的。
 *  - 興趣／目標若出現疑似敏感字詞，擋下送出（blocked_reasons）。
 */
import { findSensitiveInFreeText, AI_PRIVACY_NOTICE } from './ai-gemini';
import { LABELS } from './labels';
import type { Announcement, AdviceFit, AiPayloadPreview, AnnouncementAdvice, NonSensitiveProfile } from './types';

export const ADVICE_REMINDER =
  '資格是否符合，請以「本機比對結果」和「原始公告」為準。這份建議只根據公告公開內容與你填的興趣、目標、偏好，AI 沒有看到你的成績、經濟條件、身分等敏感資料。';

export const ADVICE_PRIVACY_NOTICE =
  '將使用你自己的 Gemini API key，把上列「公告公開內容」與「你的興趣、目標、偏好」送到 Google 分析。' +
  '成績、家庭經濟、特殊身分、姓名、學號、申請紀錄，以及由這些資料推出的本機資格比對結果，都不會送出。' +
  '回答只存在這支手機。' + AI_PRIVACY_NOTICE.slice(AI_PRIVACY_NOTICE.indexOf('注意：'));

/** 會送出的欄位（白名單） */
export interface AdvicePayload {
  announcement: {
    title: string;
    category: string;
    summary: string;
    highlights: string[];
    deadline: string | null;
    starts_at: string | null;
    benefit: string | null;
    requirements: { interview: string; online: string; team: string; documents: string[] };
    /** 公告原文中的申請條件（公開內容，不是對使用者的判定） */
    conditions: string[];
  };
  student: { interests: string[]; goals: string[]; preferences: string[] };
}

const yn = (v: boolean | null, yes: string, no: string) => (v == null ? '公告未提及' : v ? yes : no);

export function buildAdvicePayload(a: Announcement, ns: NonSensitiveProfile): AdvicePayload {
  const t = a.requirements.team_size;
  const prefs: string[] = [];
  if (ns.preferences.avoid_interview) prefs.push('不想面試');
  if (ns.preferences.prefer_online) prefs.push('偏好線上活動');
  if (ns.preferences.team === 'solo') prefs.push('偏好個人參加');
  if (ns.preferences.team === 'team') prefs.push('偏好組隊');
  const conditions = [...(a.eligibility.source_text ? [a.eligibility.source_text] : []), ...a.eligibility.other_conditions];
  return {
    announcement: {
      title: a.title,
      category: LABELS.category[a.category],
      summary: a.summary,
      highlights: a.highlights,
      deadline: a.deadline_text ?? a.deadline_at,
      starts_at: a.starts_at,
      benefit: a.benefit.text ?? (a.benefit.amount_twd != null ? `最高 ${a.benefit.amount_twd} 元` : null),
      requirements: {
        interview: yn(a.requirements.interview, '需要面試', '不需要面試'),
        online: yn(a.requirements.online, '線上進行', '非線上'),
        team: t ? `${t.min ?? 1}–${t.max ?? '不限'} 人` : '公告未提及或個人',
        documents: a.requirements.documents,
      },
      conditions: [...new Set(conditions)],
    },
    student: { interests: [...ns.interests], goals: ns.goals.map((g) => LABELS.goal[g]), preferences: prefs },
  };
}

export function advicePayloadFields(p: AdvicePayload): AiPayloadPreview['fields'] {
  const f: AiPayloadPreview['fields'] = [];
  const add = (label: string, value: string | null | undefined) => value && f.push({ label, value });
  const a = p.announcement;
  add('公告標題', a.title);
  add('公告類別', a.category);
  add('公告摘要', a.summary);
  add('公告重點', a.highlights.join('；'));
  add('截止時間', a.deadline);
  add('獎金／補助', a.benefit);
  add('公告要求', `${a.requirements.interview}、${a.requirements.online}、人數 ${a.requirements.team}`);
  add('需繳文件', a.requirements.documents.join('、'));
  add('公告的申請條件', a.conditions.join('；'));
  add('你的興趣', p.student.interests.join('、'));
  add('你的目標', p.student.goals.join('、'));
  add('你的偏好', p.student.preferences.join('、'));
  return f;
}

export function buildAdvicePreview(a: Announcement, ns: NonSensitiveProfile): AiPayloadPreview {
  const payload = buildAdvicePayload(a, ns);
  const blocked: string[] = [];
  const s = payload.student;
  if (!s.interests.length && !s.goals.length && !s.preferences.length) blocked.push('請先在個人中心填寫興趣、目標或偏好，AI 才能判斷這則公告適不適合你');
  const hits = findSensitiveInFreeText([...s.interests, ...s.goals].join(' '));
  if (hits.length) blocked.push(`興趣或目標中可能含有「${hits.join('、')}」，請刪除後再送出（敏感資料只能用本機表單設定）`);
  return { fields: advicePayloadFields(payload), notice: ADVICE_PRIVACY_NOTICE, blocked_reasons: blocked };
}

/** 輸入指紋：公告內容或使用者需求改變就不同（簡單雜湊，只用來判斷過期，不是安全用途） */
export function adviceDigest(a: Announcement, ns: NonSensitiveProfile): string {
  const text = JSON.stringify([a.content_hash, a.revision, buildAdvicePayload(a, ns).student]);
  let h = 5381;
  for (let i = 0; i < text.length; i++) h = ((h * 33) ^ text.charCodeAt(i)) >>> 0;
  return h.toString(16);
}

export const ADVICE_SCHEMA = {
  type: 'object',
  properties: {
    fit: { type: 'string', enum: ['good', 'maybe', 'poor'] },
    fit_reason: { type: 'string' },
    goal_relevance: { type: 'string' },
    documents: { type: 'array', items: { type: 'string' } },
    steps: { type: 'array', items: { type: 'string' } },
    deadline_note: { type: 'string' },
  },
  required: ['fit', 'fit_reason', 'goal_relevance', 'documents', 'steps', 'deadline_note'],
};

export function buildAdvicePrompt(p: AdvicePayload, today: string): string {
  return [
    '你是大學校園機會（獎學金、競賽、實習、研究計畫、活動）的諮詢助理。請根據「公告內容」與「學生的興趣、目標、偏好」，回答這則公告適不適合這位學生。只輸出 JSON。',
    '規則：',
    '1. fit：good（適合）／maybe（可能適合）／poor（不太適合）。只依公告的性質與學生的興趣、目標、偏好判斷。',
    '2. fit_reason：一句話理由（繁體中文，50 字內）。',
    '3. goal_relevance：這則公告跟學生目標的關聯，例如「競賽成果可以當研究所推甄的作品」；學生沒有填目標或看不出關聯時，寫「公告與你填寫的目標沒有明顯關聯」。',
    '4. documents、steps、deadline_note：只能整理公告裡明確寫到的文件、申請步驟與截止時間；公告沒寫的不要猜，documents 或 steps 沒有就回傳空陣列，deadline_note 沒寫就寫「公告未寫明截止時間」。',
    '5. 你看不到學生的成績、家庭經濟、特殊身分等資料，所以不要判斷學生符不符合這些申請資格；也不要推測學生的這些狀況。資格相關只能提醒「請以原始公告為準」。',
    '6. 不要編造金額、日期、網址或規定。',
    `今天日期：${today}`,
    '',
    `公告內容：${JSON.stringify(p.announcement)}`,
    `學生需求：${JSON.stringify(p.student)}`,
  ].join('\n');
}

const str = (v: unknown, max: number): string => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const list = (v: unknown, max: number, len: number): string[] =>
  Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && x.trim() !== '').map((x) => x.trim().slice(0, len)).slice(0, max) : [];

export function validateAdvice(raw: unknown, announcementId: string, model: string, digest: string, now = new Date()): AnnouncementAdvice {
  const r = (raw ?? {}) as Record<string, unknown>;
  if (r.fit !== 'good' && r.fit !== 'maybe' && r.fit !== 'poor') throw new Error('AI 回傳的格式無法解讀，請稍後再試');
  return {
    announcement_id: announcementId,
    fit: r.fit as AdviceFit,
    fit_reason: str(r.fit_reason, 120),
    goal_relevance: str(r.goal_relevance, 200),
    preparation: { documents: list(r.documents, 10, 80), steps: list(r.steps, 8, 120), deadline_note: str(r.deadline_note, 120) },
    reminder: ADVICE_REMINDER,
    generated_at: now.toISOString(),
    model,
    input_digest: digest,
    stale: false,
  };
}
