/**
 * 本機媒合引擎（純函式，不需 LLM、不連網）
 * 規則見 API_CONTRACT.md §4。負責人：Claude Code
 *
 * 隱私：敏感條件（成績、經濟、身分）只出現在 checks（sensitive=true），
 * 不放進 reasons / reason_summary，避免在首頁或螢幕錄影中直接曝光。
 */
import { getCountdown } from './countdown';
import { LABELS, gradeLabel } from './labels';
import type { Announcement, CriterionCheck, EligibilityVerdict, MatchReason, MatchResult, Profile } from './types';

// ── 名稱正規化（科系、學院） ──────────────────────
const ALIASES: [RegExp, string][] = [
  [/^資工/, '資訊工程'],
  [/^資管/, '資訊管理'],
  [/^電機/, '電機工程'],
  [/^機械/, '機械'],
];

export function normalizeUnit(name: string): string {
  let s = name.replace(/\s+/g, '').replace(/(學系|學位學程|系|學程)$/, '');
  for (const [re, full] of ALIASES) {
    if (re.test(s) && !s.startsWith(full)) s = s.replace(re, full);
  }
  return s;
}

export function unitMatches(required: string, actual: string): boolean {
  const a = normalizeUnit(required);
  const b = normalizeUnit(actual);
  if (!a || !b) return false;
  return a === b || a.includes(b) || b.includes(a);
}

function listText(items: string[]): string {
  return items.join('、');
}

const lower = (s: string) => s.trim().toLowerCase();

/** 中英混排加空白：「對 AI 有興趣」「對程式設計有興趣」 */
function pad(term: string): string {
  const head = /^[A-Za-z0-9]/.test(term) ? ' ' : '';
  const tail = /[A-Za-z0-9]$/.test(term) ? ' ' : '';
  return `${head}${term}${tail}`;
}

// ── 資格比對 ──────────────────────────────────
function eligibilityChecks(a: Announcement, p: Profile): CriterionCheck[] {
  const e = a.eligibility;
  const ns = p.nonSensitive;
  const s = p.sensitive;
  const checks: CriterionCheck[] = [];

  if (e.departments && e.departments.length) {
    const req = `限${listText(e.departments)}`;
    if (!ns.department) checks.push({ key: 'department', status: 'unknown', label: '科系', detail: `${req}；你尚未填寫科系`, sensitive: false });
    else {
      const ok = e.departments.some((d) => unitMatches(d, ns.department!));
      checks.push({ key: 'department', status: ok ? 'met' : 'not_met', label: '科系', detail: `${req}；你是${ns.department}`, sensitive: false });
    }
  }

  if (e.colleges && e.colleges.length) {
    const req = `限${listText(e.colleges)}`;
    if (!ns.college) checks.push({ key: 'college', status: 'unknown', label: '學院', detail: `${req}；你尚未填寫學院`, sensitive: false });
    else {
      const ok = e.colleges.some((c) => unitMatches(c, ns.college!));
      checks.push({ key: 'college', status: ok ? 'met' : 'not_met', label: '學院', detail: `${req}；你是${ns.college}`, sensitive: false });
    }
  }

  if (e.grades && e.grades.length) {
    const req = `限${listText(e.grades.map(gradeLabel))}`;
    if (ns.grade == null) checks.push({ key: 'grade', status: 'unknown', label: '年級', detail: `${req}；你尚未填寫年級`, sensitive: false });
    else {
      const ok = e.grades.includes(ns.grade);
      checks.push({ key: 'grade', status: ok ? 'met' : 'not_met', label: '年級', detail: `${req}；你是${gradeLabel(ns.grade)}`, sensitive: false });
    }
  }

  if (e.degrees && e.degrees.length) {
    const req = `限${listText(e.degrees.map((d) => LABELS.degree[d]))}`;
    if (!ns.degree) checks.push({ key: 'degree', status: 'unknown', label: '學制', detail: `${req}；你尚未填寫學制`, sensitive: false });
    else {
      const ok = e.degrees.includes(ns.degree);
      checks.push({ key: 'degree', status: ok ? 'met' : 'not_met', label: '學制', detail: `${req}；你是${LABELS.degree[ns.degree]}`, sensitive: false });
    }
  }

  if (e.min_avg_score != null) {
    const req = `需學業平均 ${e.min_avg_score} 分以上`;
    if (s.avg_score == null) checks.push({ key: 'avg_score', status: 'unknown', label: '成績', detail: `${req}；你尚未填寫成績`, sensitive: true });
    else {
      const ok = s.avg_score >= e.min_avg_score;
      checks.push({ key: 'avg_score', status: ok ? 'met' : 'not_met', label: '成績', detail: `${req}；你${ok ? '符合' : '未達門檻'}`, sensitive: true });
    }
  }

  const econReq = e.economic_status?.length ? e.economic_status : null;
  const idReq = e.identities?.length ? e.identities : null;
  if (e.economic_or_identity && econReq && idReq) {
    // 擇一即可：合併成一項比對
    const labels = [...econReq.map((x) => LABELS.economicStatus[x]), ...idReq.map((x) => LABELS.identity[x])];
    const req = `具下列任一項：${listText(labels)}`;
    const econOk = s.economic_status != null && econReq.some((x) => s.economic_status!.includes(x));
    const idOk = s.identities != null && idReq.some((x) => s.identities!.includes(x));
    let status: CriterionCheck['status'];
    if (econOk || idOk) status = 'met';
    else if (s.economic_status == null || s.identities == null) status = 'unknown';
    else status = 'not_met';
    const tail = status === 'met' ? '你符合' : status === 'unknown' ? '你尚未填寫完整' : '你未具備';
    checks.push({ key: 'economic_status', status, label: '經濟或身分條件', detail: `${req}；${tail}`, sensitive: true });
  } else {
    pushEconomicAndIdentity();
  }

  function pushEconomicAndIdentity() {
  if (e.economic_status && e.economic_status.length) {
    const req = `限${listText(e.economic_status.map((x) => LABELS.economicStatus[x]))}`;
    if (s.economic_status == null) checks.push({ key: 'economic_status', status: 'unknown', label: '經濟條件', detail: `${req}；你尚未填寫`, sensitive: true });
    else {
      const ok = e.economic_status.some((x) => s.economic_status!.includes(x));
      checks.push({ key: 'economic_status', status: ok ? 'met' : 'not_met', label: '經濟條件', detail: `${req}；你${ok ? '符合' : '未具備'}`, sensitive: true });
    }
  }

  if (e.identities && e.identities.length) {
    const req = `限${listText(e.identities.map((x) => LABELS.identity[x]))}`;
    if (s.identities == null) checks.push({ key: 'identities', status: 'unknown', label: '特殊身分', detail: `${req}；你尚未填寫`, sensitive: true });
    else {
      const ok = e.identities.some((x) => s.identities!.includes(x));
      checks.push({ key: 'identities', status: ok ? 'met' : 'not_met', label: '特殊身分', detail: `${req}；你${ok ? '符合' : '未具備'}`, sensitive: true });
    }
  }
  }

  for (const cond of e.other_conditions) {
    checks.push({ key: 'other', status: 'manual', label: '其他條件', detail: cond, sensitive: false });
  }
  return checks;
}

/**
 * 還沒填任何「判斷資格需要的條件」（學院、科系、學制、年級、成績、經濟條件、特殊身分）。
 * 這時不能說「符合」或「可能符合」，只能說資料不足。興趣、目標、偏好不影響資格判定，所以不算。
 */
export function isProfileEmpty(p: Profile | null | undefined): boolean {
  if (!p) return true;
  const n = p.nonSensitive, s = p.sensitive;
  return !n.college && !n.department && !n.degree && n.grade == null && s.avg_score == null && s.economic_status == null && s.identities == null;
}

function verdictOf(checks: CriterionCheck[]): EligibilityVerdict {
  if (checks.some((c) => c.status === 'not_met')) return 'ineligible';
  if (checks.some((c) => c.status === 'unknown')) return 'unknown';
  if (checks.some((c) => c.status === 'manual')) return 'likely';
  return 'eligible';
}

const BASE_SCORE: Record<Exclude<EligibilityVerdict, 'ineligible'>, number> = { eligible: 40, likely: 35, unknown: 20 };

// ── 主函式 ────────────────────────────────────
export function matchAnnouncement(a: Announcement, p: Profile, now: Date = new Date()): MatchResult {
  const checks = eligibilityChecks(a, p);
  const noCriteria = isProfileEmpty(p);
  const base = verdictOf(checks);
  const verdict: EligibilityVerdict = noCriteria && base !== 'ineligible' ? 'unknown' : base;
  const countdown = getCountdown(a.deadline_at, now);
  const ns = p.nonSensitive;

  const eligibilityReasons: MatchReason[] = [];
  const goalReasons: MatchReason[] = [];
  const interestReasons: MatchReason[] = [];
  const preferenceReasons: MatchReason[] = [];
  const warnings: string[] = [];
  let bonus = 0;

  // 資格原因（只用非敏感條件）
  for (const c of checks) {
    if (c.status !== 'met' || c.sensitive) continue;
    if (c.key === 'department' && ns.department) eligibilityReasons.push({ type: 'eligibility', text: ns.department });
    if (c.key === 'college' && ns.college) eligibilityReasons.push({ type: 'eligibility', text: ns.college });
    if (c.key === 'grade' && ns.grade != null) eligibilityReasons.push({ type: 'eligibility', text: gradeLabel(ns.grade) });
  }
  // 學制原因只有在沒有更具體的資格原因時才列出
  if (!eligibilityReasons.length && checks.some((c) => c.key === 'degree' && c.status === 'met') && ns.degree) {
    eligibilityReasons.push({ type: 'eligibility', text: LABELS.degree[ns.degree] });
  }

  // 目標
  const goalHits = ns.goals.filter((g) => a.goal_tags.includes(g));
  for (const g of goalHits) goalReasons.push({ type: 'goal', text: LABELS.goalReason[g] });
  if (goalHits.length) bonus += 15;

  // 興趣（使用者興趣 + 自帶 AI 補充的標籤；關鍵字比對標題與摘要）
  const tagSet = new Map(a.tags.map((t) => [lower(t), t]));
  const interests = [...ns.interests, ...(p.aiFilters?.interest_tags ?? [])];
  const seen = new Set<string>();
  for (const it of interests) {
    const key = lower(it);
    if (seen.has(key)) continue;
    seen.add(key);
    if (tagSet.has(key)) interestReasons.push({ type: 'interest', text: `對${pad(it)}有興趣` });
  }
  const haystack = lower(`${a.title} ${a.summary}`);
  for (const kw of p.aiFilters?.keywords ?? []) {
    const key = lower(kw);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    if (haystack.includes(key)) interestReasons.push({ type: 'interest', text: `與「${kw}」相關` });
  }
  bonus += Math.min(interestReasons.length * 10, 30);

  // 偏好
  const req = a.requirements;
  const pref = ns.preferences;
  if (pref.avoid_interview) {
    if (req.interview === false) {
      preferenceReasons.push({ type: 'preference', text: '免面試' });
      bonus += 5;
    } else if (req.interview === true) {
      warnings.push('需要面試（你設定了不想面試）');
      bonus -= 10;
    }
  } else if (req.interview === true) {
    warnings.push('需要面試');
  }
  if (pref.prefer_online) {
    if (req.online === true) {
      preferenceReasons.push({ type: 'preference', text: '線上進行' });
      bonus += 5;
    } else if (req.online === false) {
      warnings.push('需現場參加或繳件（你偏好線上）');
      bonus -= 10;
    }
  }
  const ts = req.team_size;
  if (ts) {
    const range = ts.min != null && ts.max != null && ts.min !== ts.max ? `${ts.min}–${ts.max}` : `${ts.min ?? ts.max}`;
    if ((ts.min ?? 1) >= 2) {
      if (pref.team === 'solo') {
        warnings.push(`需 ${range} 人組隊（你偏好個人參加）`);
        bonus -= 10;
      } else warnings.push(`需 ${range} 人組隊`);
    } else if (ts.max === 1 && pref.team === 'team') {
      warnings.push('限個人參加（你偏好組隊）');
      bonus -= 10;
    }
  }

  if (p.aiFilters?.boost_categories.includes(a.category)) bonus += 5;
  if (a.ai.confidence === 'low' || a.ai.issues.length) warnings.push('AI 解析可能有誤，請以原始公告為準');

  // 分數
  let score = 0;
  if (verdict !== 'ineligible' && countdown.urgency !== 'expired') {
    score = Math.max(0, Math.min(100, BASE_SCORE[verdict] + bonus));
  }
  if (countdown.urgency === 'expired') warnings.unshift('已超過截止時間');

  const reasons = [...eligibilityReasons, ...goalReasons, ...interestReasons, ...preferenceReasons];

  // 一句話原因
  let reason_summary: string;
  if (verdict === 'ineligible') {
    const failed = [...new Set(checks.filter((c) => c.status === 'not_met').map((c) => c.label))];
    reason_summary = `不符合：${failed.join('、')}`;
  } else if (countdown.urgency === 'expired') {
    reason_summary = '已截止';
  } else if (noCriteria) {
    reason_summary = '尚未設定條件，無法判斷是否符合';
  } else {
    const top = reasons.filter((r) => r.type !== 'preference').slice(0, 4);
    if (top.length < 4) top.push(...preferenceReasons.slice(0, 4 - top.length));
    const manual = checks.filter((c) => c.status === 'manual').length;
    const unknown = checks.filter((c) => c.status === 'unknown').length;
    const notes: string[] = [];
    if (manual) notes.push(`另有 ${manual} 項需自行確認`);
    if (unknown) notes.push(`${unknown} 項資料未填`);
    if (top.length) {
      reason_summary = `你符合：${top.map((r) => r.text).join('、')}`;
      if (notes.length) reason_summary += `（${notes.join('，')}）`;
    } else if (checks.length === 0) {
      // 公告沒有列出任何限制條件：不是「你符合」，只是沒有條件需要比對
      reason_summary = '公告未列出限制條件';
    } else {
      // 有條件但沒有任何一項能由你填的資料自動判斷：不能寫「符合」
      reason_summary = `沒有可自動判斷的條件，請自行確認公告資格（${notes.join('，') || `${checks.length} 項條件`}）`;
    }
  }

  return { announcement_id: a.id, verdict, score, checks, reasons, reason_summary, warnings, countdown };
}
