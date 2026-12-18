/**
 * 自帶 AI：需求分析（純邏輯，不依賴手機原生模組，可在電腦上測試）
 * 負責人：Claude Code
 *
 * 隱私硬性規則（CLAUDE.md §5）：
 *  - 只會送出「非敏感需求」白名單欄位（buildPayload），敏感條件（SensitiveProfile）不會被讀取。
 *  - 自由描述 free_text 由使用者輸入，可能誤填敏感資訊 → 送出前用 findSensitiveInFreeText 檢查，有疑慮就擋下。
 */
import { LABELS, gradeLabel } from './labels';
import type { AiDerivedFilters, AiPayloadPreview, Category, Goal, NonSensitiveProfile, SensitiveProfile } from './types';

export const DEFAULT_AI_MODEL = 'gemini-3.5-flash-lite';
const ENDPOINT = 'https://generativelanguage.googleapis.com/v1beta/models';
const CATEGORIES: Category[] = ['scholarship', 'competition', 'internship', 'research', 'activity', 'other'];

export const AI_PRIVACY_NOTICE =
  '將使用你自己的 Gemini API key，把上列「非敏感需求」送到 Google 分析，轉成篩選條件後只存在手機。' +
  '成績、家庭經濟、特殊身分、姓名、學號、申請紀錄永遠不會送出。' +
  '注意：Gemini 免費方案的輸入可能被 Google 用於改進產品或人工審查，請勿在自由描述中填寫個人資料。';

/** 會送出的欄位（白名單）。只接受 NonSensitiveProfile，型別上就拿不到敏感資料。 */
export interface AiPayload {
  college: string | null;
  department: string | null;
  degree: string | null;
  grade: string | null;
  interests: string[];
  goals: string[];
  preferences: string[];
  free_text: string;
}

export function buildPayload(ns: NonSensitiveProfile): AiPayload {
  const prefs: string[] = [];
  if (ns.preferences.avoid_interview) prefs.push('不想面試');
  if (ns.preferences.prefer_online) prefs.push('偏好線上活動');
  if (ns.preferences.team === 'solo') prefs.push('偏好個人參加');
  if (ns.preferences.team === 'team') prefs.push('偏好組隊');
  return {
    college: ns.college,
    department: ns.department,
    degree: ns.degree ? LABELS.degree[ns.degree] : null,
    grade: ns.grade != null ? gradeLabel(ns.grade) : null,
    interests: [...ns.interests],
    goals: ns.goals.map((g: Goal) => LABELS.goal[g]),
    preferences: prefs,
    free_text: ns.free_text.trim(),
  };
}

export function payloadFields(p: AiPayload): AiPayloadPreview['fields'] {
  const fields: AiPayloadPreview['fields'] = [];
  const add = (label: string, value: string | null) => {
    if (value) fields.push({ label, value });
  };
  add('學院', p.college);
  add('科系', p.department);
  add('學制', p.degree);
  add('年級', p.grade);
  add('興趣', p.interests.join('、'));
  add('目標', p.goals.join('、'));
  add('偏好', p.preferences.join('、'));
  add('自由描述', p.free_text);
  return fields;
}

// ── 自由描述的敏感資訊檢查 ───────────────────────
const SENSITIVE_PATTERNS: [RegExp, string][] = [
  [/低收|中低收|清寒|弱勢|家境|經濟(困難|不利|狀況)|年收|所得|貧/, '家庭經濟狀況'],
  [/原住民|身心障礙|身障|新住民|單親|特殊境遇|僑生|港澳生|外籍生|境外生/, '特殊身分'],
  [/成績|平均|GPA|績分|排名|班排|\d{2,3}\s*分(?!鐘)/i, '學業成績'],
  [/學號|身分證|身份證|[A-Z][12]\d{8}/i, '學號或身分證'],
  [/申請(過|紀錄|記錄)|已申請|錄取|落選|沒上/, '申請紀錄'],
  [/\b\d{8,10}\b/, '疑似學號或電話'],
];

/** 回傳自由描述中可能含有的敏感資訊類型（空陣列 = 沒發現） */
export function findSensitiveInFreeText(text: string, sensitive?: SensitiveProfile): string[] {
  const hits = new Set<string>();
  for (const [re, label] of SENSITIVE_PATTERNS) if (re.test(text)) hits.add(label);
  if (sensitive?.name && sensitive.name.length >= 2 && text.includes(sensitive.name)) hits.add('姓名');
  if (sensitive?.student_id && text.includes(sensitive.student_id)) hits.add('學號');
  return [...hits];
}

export function buildPreview(ns: NonSensitiveProfile, sensitive?: SensitiveProfile): AiPayloadPreview {
  const payload = buildPayload(ns);
  const hits = payload.free_text ? findSensitiveInFreeText(payload.free_text, sensitive) : [];
  return {
    fields: payloadFields(payload),
    notice: AI_PRIVACY_NOTICE,
    blocked_reasons: hits.map((h) => `自由描述中可能含有「${h}」，請刪除後再送出（敏感資料只能用本機表單設定）`),
  };
}

// ── Gemini 呼叫 ─────────────────────────────────
const RESPONSE_SCHEMA = {
  type: 'object',
  properties: {
    interest_tags: { type: 'array', items: { type: 'string' } },
    boost_categories: { type: 'array', items: { type: 'string', enum: CATEGORIES } },
    keywords: { type: 'array', items: { type: 'string' } },
    explanation: { type: 'string' },
  },
  required: ['interest_tags', 'boost_categories', 'keywords', 'explanation'],
};

export function buildPrompt(payload: AiPayload, knownTags: string[]): string {
  return [
    '你是大學校園機會（獎學金、競賽、實習、研究計畫、活動）的推薦助理。',
    '請根據學生的「非敏感需求」，產生用來篩選公告的條件。只輸出 JSON。',
    '規則：',
    '1. interest_tags：3–8 個興趣標籤，優先從「現有公告標籤」中挑選相符的，必要時可補充，每個 2–8 字。',
    '2. boost_categories：最值得優先推薦的公告類別（scholarship 獎助學金、competition 競賽、internship 實習、research 研究計畫、activity 活動、other）。',
    '3. keywords：3–8 個可用來比對公告標題或摘要的中文關鍵字。',
    '4. explanation：用 1–2 句繁體中文向學生說明你的判斷，不要猜測或提及學生的經濟狀況、身分、成績。',
    '',
    `現有公告標籤：${knownTags.slice(0, 60).join('、') || '（無）'}`,
    '',
    `學生需求：${JSON.stringify(payload)}`,
  ].join('\n');
}

const clean = (xs: unknown, max: number): string[] =>
  Array.isArray(xs) ? [...new Set(xs.filter((x): x is string => typeof x === 'string').map((x) => x.trim()).filter((x) => x && x.length <= 20))].slice(0, max) : [];

export function validateFilters(raw: unknown, model: string, now = new Date()): AiDerivedFilters {
  const r = (raw ?? {}) as Record<string, unknown>;
  return {
    generated_at: now.toISOString(),
    provider: 'gemini',
    model,
    interest_tags: clean(r.interest_tags, 8),
    boost_categories: clean(r.boost_categories, 3).filter((c): c is Category => (CATEGORIES as string[]).includes(c)),
    keywords: clean(r.keywords, 8),
    explanation: typeof r.explanation === 'string' ? r.explanation.slice(0, 200) : '',
    stale: false,
  };
}

/** 呼叫 Gemini（REST）。暫時性錯誤（逾時、網路、429、5xx）重試 1 次；失敗時丟出繁體中文錯誤訊息。 */
export async function callGemini(opts: {
  apiKey: string;
  model: string;
  prompt: string;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
  /** 結構化輸出的 JSON schema；省略 = 需求分析用的 schema */
  schema?: object;
}): Promise<unknown> {
  const doFetch = opts.fetchImpl ?? fetch;
  const body = JSON.stringify({
    contents: [{ role: 'user', parts: [{ text: opts.prompt }] }],
    generationConfig: { temperature: 0.2, responseMimeType: 'application/json', responseJsonSchema: opts.schema ?? RESPONSE_SCHEMA },
  });
  let lastError = 'AI 服務暫時無法使用，請稍後再試';
  for (let attempt = 0; attempt < 2; attempt++) {
    if (attempt > 0) await new Promise((r) => setTimeout(r, 3000));
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), opts.timeoutMs ?? 30_000);
    let res: Response;
    try {
      res = await doFetch(`${ENDPOINT}/${encodeURIComponent(opts.model)}:generateContent`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': opts.apiKey },
        body,
        signal: controller.signal,
      });
    } catch (e) {
      lastError = e instanceof Error && e.name === 'AbortError' ? '連線逾時，請確認網路後再試' : '網路連線失敗，請確認網路後再試';
      continue;
    } finally {
      clearTimeout(timer);
    }

    if (res.ok) {
      const json = (await res.json()) as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
      const text = json.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('') ?? '';
      try {
        return JSON.parse(text);
      } catch {
        throw new Error('AI 回傳的格式無法解讀，請稍後再試');
      }
    }
    if (res.status === 400 || res.status === 401 || res.status === 403) throw new Error('API key 無效或沒有權限，請確認 key 是否正確');
    if (res.status === 404) throw new Error(`找不到模型「${opts.model}」，請在 AI 設定改用其他模型`);
    if (res.status === 429) lastError = '已超過 API 使用額度，請稍後再試';
    else if (res.status >= 500) lastError = `AI 服務暫時無法使用（${res.status}），請稍後再試`;
    else throw new Error(`AI 服務回傳錯誤（${res.status}）`);
  }
  throw new Error(lastError);
}
