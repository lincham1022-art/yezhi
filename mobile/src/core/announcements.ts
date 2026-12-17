/**
 * 公告資料、推薦、收藏（App 內部的公告資料庫）。負責人：Claude Code
 *
 * 資料來源優先順序：遠端快取（refreshFeed 下載過的）＞ 內建真實資料（data/bundled-feed.json）
 * 模擬資料（mock/announcements.mock.json）依 INCLUDE_MOCK_DEFAULT 混入，且一律 is_mock=true。
 */
import { INCLUDE_MOCK_DEFAULT } from './config';
import bundledJson from './data/bundled-feed.json';
import mockJson from '../mock/announcements.mock.json';
import { emitChange } from './events';
import { matchAnnouncement } from './matching';
import { getProfile } from './profile';
import { KEYS, readJson, writeJson } from './storage';
import { ensureTracking, removeTracking } from './tracking';
import type { Announcement, AnnouncementFeed, FeedInfo, Recommendation, SearchFilters } from './types';

const BUNDLED = bundledJson as unknown as AnnouncementFeed;
const MOCK = mockJson as unknown as AnnouncementFeed;

let feedCache: { feed: AnnouncementFeed; source: FeedInfo['source'] } | null = null;
let savedCache: Set<string> | null = null;

async function loadFeed() {
  if (!feedCache) {
    const remote = await readJson<AnnouncementFeed | null>(KEYS.feedCache, null);
    // 快取只在比內建資料新的時候使用（安裝新版 App 時，內建資料可能比舊快取新）
    const useRemote = remote && remote.schema_version === '1.0' && Array.isArray(remote.announcements) && remote.generated_at > BUNDLED.generated_at;
    feedCache = useRemote ? { feed: remote, source: 'remote' } : { feed: BUNDLED, source: 'bundled' };
  }
  return feedCache;
}

function byPublishedDesc(a: Announcement, b: Announcement) {
  return (b.source.published_at ?? '').localeCompare(a.source.published_at ?? '');
}

export async function getAnnouncements(): Promise<Announcement[]> {
  const { feed } = await loadFeed();
  const real = feed.announcements;
  const ids = new Set(real.map((a) => a.id));
  const mock = INCLUDE_MOCK_DEFAULT ? MOCK.announcements.filter((a) => !ids.has(a.id)) : [];
  return [...real, ...mock].sort(byPublishedDesc);
}

export async function getAnnouncement(id: string): Promise<Announcement | null> {
  return (await getAnnouncements()).find((a) => a.id === id) ?? null;
}

export async function getFeedInfo(): Promise<FeedInfo> {
  const { feed, source } = await loadFeed();
  const all = await getAnnouncements();
  return {
    source,
    generated_at: feed.generated_at,
    last_checked_at: await readJson<string | null>(KEYS.feedCheckedAt, null),
    total: all.length,
    mock_count: all.filter((a) => a.is_mock).length,
  };
}

/** 內部用：目前使用中的公告資料（update.ts 比對新舊用） */
export async function getCurrentFeed(): Promise<AnnouncementFeed> {
  return (await loadFeed()).feed;
}

/** 內部用：refreshFeed 下載成功後寫入 */
export async function setRemoteFeed(feed: AnnouncementFeed): Promise<void> {
  await writeJson(KEYS.feedCache, feed);
  feedCache = { feed, source: 'remote' };
  emitChange();
}

// ── 收藏 ──────────────────────────────────────
async function loadSaved(): Promise<Set<string>> {
  if (!savedCache) savedCache = new Set(await readJson<string[]>(KEYS.saved, []));
  return savedCache;
}

export async function isSaved(id: string): Promise<boolean> {
  return (await loadSaved()).has(id);
}

export async function toggleSaved(id: string): Promise<boolean> {
  const set = await loadSaved();
  const next = !set.has(id);
  if (next) set.add(id);
  else set.delete(id);
  await writeJson(KEYS.saved, [...set]);
  if (next) await ensureTracking(id);
  else await removeTracking(id);
  emitChange();
  return next;
}

// ── 推薦 ──────────────────────────────────────
async function buildAll(now = new Date()): Promise<Recommendation[]> {
  const [list, profile, saved] = await Promise.all([getAnnouncements(), getProfile(), loadSaved()]);
  return list.map((announcement) => ({
    announcement,
    match: matchAnnouncement(announcement, profile, now),
    saved: saved.has(announcement.id),
  }));
}

function deadlineAsc(a: Recommendation, b: Recommendation) {
  const x = a.announcement.deadline_at ? Date.parse(a.announcement.deadline_at) : Infinity;
  const y = b.announcement.deadline_at ? Date.parse(b.announcement.deadline_at) : Infinity;
  return x - y;
}

export interface RecommendationOptions {
  includeIneligible?: boolean;
  includeExpired?: boolean;
  limit?: number;
}

export async function getRecommendations(options: RecommendationOptions = {}): Promise<Recommendation[]> {
  const all = await buildAll();
  const list = all
    .filter((r) => options.includeIneligible || r.match.verdict !== 'ineligible')
    .filter((r) => options.includeExpired || r.match.countdown.urgency !== 'expired')
    .sort((a, b) => b.match.score - a.match.score || deadlineAsc(a, b));
  return options.limit ? list.slice(0, options.limit) : list;
}

export async function getRecommendation(id: string): Promise<Recommendation | null> {
  return (await buildAll()).find((r) => r.announcement.id === id) ?? null;
}

export async function getUpcomingDeadlines(days = 14): Promise<Recommendation[]> {
  return (await buildAll())
    .filter((r) => {
      const c = r.match.countdown;
      return r.match.verdict !== 'ineligible' && c.urgency !== 'expired' && c.urgency !== 'none' && (c.days_left ?? Infinity) < days;
    })
    .sort(deadlineAsc);
}

/** 收藏清單：未截止（近到遠）→ 無截止日 → 已截止（最近截止的在前） */
export async function getSaved(): Promise<Recommendation[]> {
  const saved = (await buildAll()).filter((r) => r.saved);
  const rank = (r: Recommendation) => (r.match.countdown.urgency === 'expired' ? 2 : r.match.countdown.urgency === 'none' ? 1 : 0);
  return saved.sort((a, b) => {
    const d = rank(a) - rank(b);
    if (d) return d;
    return rank(a) === 2 ? -deadlineAsc(a, b) : deadlineAsc(a, b);
  });
}

// ── 重要異動 ──────────────────────────────────
const changeKey = (a: Announcement) => `${a.id}@${a.revision}`;

export async function getImportantChanges(): Promise<Recommendation[]> {
  const seen = new Set(await readJson<string[]>(KEYS.seenChanges, []));
  return (await buildAll()).filter(
    (r) => r.announcement.changes.length > 0 && !seen.has(changeKey(r.announcement)) && r.match.verdict !== 'ineligible',
  );
}

export async function markChangesSeen(id: string): Promise<void> {
  const a = await getAnnouncement(id);
  if (!a) return;
  const seen = new Set(await readJson<string[]>(KEYS.seenChanges, []));
  seen.add(changeKey(a));
  await writeJson(KEYS.seenChanges, [...seen]);
  emitChange();
}

// ── 搜尋 ──────────────────────────────────────
export async function searchAnnouncements(query: string, filters: SearchFilters = {}): Promise<Recommendation[]> {
  const q = query.trim().toLowerCase();
  return (await buildAll())
    .filter((r) => {
      const a = r.announcement;
      if (filters.categories?.length && !filters.categories.includes(a.category)) return false;
      if (filters.eligible_only && (r.match.verdict === 'ineligible' || r.match.verdict === 'unknown')) return false;
      if (filters.hide_expired && r.match.countdown.urgency === 'expired') return false;
      if (filters.hide_mock && a.is_mock) return false;
      if (!q) return true;
      const text = [a.title, a.summary, ...a.highlights, ...a.tags, a.source.publisher ?? ''].join(' ').toLowerCase();
      return q.split(/\s+/).every((word) => text.includes(word));
    })
    .sort((a, b) => byPublishedDesc(a.announcement, b.announcement));
}

// ── 表單選項 ──────────────────────────────────
export function getOptions(): { colleges: string[]; departments: { college: string | null; name: string }[]; interests: string[] } {
  const all = [...BUNDLED.announcements, ...(INCLUDE_MOCK_DEFAULT ? MOCK.announcements : [])];
  const colleges = new Set<string>();
  const departments = new Set<string>();
  const tagCount = new Map<string, number>();
  for (const a of all) {
    a.eligibility.colleges?.forEach((c) => colleges.add(c));
    a.eligibility.departments?.forEach((d) => departments.add(d));
    a.tags.forEach((t) => tagCount.set(t, (tagCount.get(t) ?? 0) + 1));
  }
  return {
    colleges: [...colleges].sort(),
    departments: [...departments].sort().map((name) => ({ college: null, name })),
    interests: [...tagCount.entries()].sort((x, y) => y[1] - x[1]).map(([t]) => t),
  };
}

export function resetAnnouncementCaches(): void {
  feedCache = null;
  savedCache = null;
}
