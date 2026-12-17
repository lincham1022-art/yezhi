/**
 * 追蹤單位（像時間軸：追蹤處室或系所，由使用者決定要不要通知）
 * 負責人：Claude Code
 *
 * 隱私：追蹤清單、通知開關、已讀紀錄只存在本機（AsyncStorage），不會送到任何伺服器或 AI。
 * 一般公告只有標題、日期、連結；只有「機會類公告」有 AI 解析結果與媒合狀態。
 * 沒追蹤的單位發出的機會公告仍會出現在 getRecommendations()（追蹤與 AI 媒合互補）。
 */
import { getAnnouncements, getRecommendations } from './announcements';
import unitsJson from './data/bundled-units.json';
import { emitChange } from './events';
import { KEYS, readJson, writeJson } from './storage';
import type { FollowableUnit, Recommendation, UnitFeedItem, UnitFeedOptions, UnitPost, UnitsFeed, UnitState } from './types';

const BUNDLED = unitsJson as unknown as UnitsFeed;

interface FollowRecord {
  followed_at: string;
  notify: boolean;
}
interface FollowStore {
  followed: Record<string, FollowRecord>;
  /** 已看過（或追蹤當下就存在）的貼文 ID。新貼文 = 不在這裡的 */
  seen: string[];
  /** 已經發過通知（或追蹤當下就存在）的貼文 ID，避免重複通知 */
  notified: string[];
}

let cache: FollowStore | null = null;

async function load(): Promise<FollowStore> {
  if (!cache) {
    const raw = await readJson<Partial<FollowStore>>(KEYS.follows, {});
    cache = { followed: raw.followed ?? {}, seen: raw.seen ?? [], notified: raw.notified ?? [] };
  }
  return cache;
}

async function persist(next: FollowStore): Promise<void> {
  cache = next;
  await writeJson(KEYS.follows, next);
}

export function resetFollowCache(): void {
  cache = null;
}

// ── 單位與貼文（內建資料；之後遠端更新會覆蓋，見 setRemoteUnits）─────────
let feed: UnitsFeed = BUNDLED;

/** 內部用：遠端單位資料（update.ts 下載成功後呼叫）。不寫入快取，由 saveUnitsFeed 負責。 */
export function setUnitsFeed(next: UnitsFeed): void {
  feed = next;
  emitChange();
}

export function getUnitsFeedMeta(): { generated_at: string; posts: UnitPost[] } {
  return { generated_at: feed.generated_at, posts: feed.posts };
}

export function isUnitsFeed(x: unknown): x is UnitsFeed {
  const f = x as UnitsFeed | null;
  return !!f && f.schema_version === '1.0' && Array.isArray(f.units) && Array.isArray(f.posts) && f.units.length > 0 && typeof f.generated_at === 'string';
}

/** 下載成功後存本機快取並套用 */
export async function saveUnitsFeed(next: UnitsFeed): Promise<void> {
  await writeJson(KEYS.unitsCache, next);
  setUnitsFeed(next);
}

/** 啟動時載入單位快取（只在比內建資料新時使用） */
export async function loadCachedUnits(): Promise<void> {
  const cached = await readJson<unknown>(KEYS.unitsCache, null);
  if (isUnitsFeed(cached) && cached.generated_at > BUNDLED.generated_at) feed = cached;
}

export function getUnits(): FollowableUnit[] {
  return feed.units.map(({ id, name, short_name, kind }) => ({ id, name, short_name, kind }));
}

export function getAllUnitPosts(): UnitPost[] {
  return feed.posts;
}

function byNewest(a: UnitPost, b: UnitPost) {
  return b.published_at.localeCompare(a.published_at) || b.id.localeCompare(a.id);
}

// ── 追蹤狀態 ─────────────────────────────────
export async function getUnitStates(): Promise<UnitState[]> {
  const store = await load();
  return getUnits().map((unit) => {
    const posts = feed.posts.filter((p) => p.unit_id === unit.id).sort(byNewest);
    const rec = store.followed[unit.id];
    return { unit, followed: !!rec, notify: !!rec?.notify, post_count: posts.length, latest_post_at: posts[0]?.published_at ?? null };
  });
}

export async function isFollowing(unitId: string): Promise<boolean> {
  return !!(await load()).followed[unitId];
}

/** 追蹤單位。追蹤當下已存在的貼文視為「已讀」，不會一次跳出一大堆通知。 */
export async function followUnit(unitId: string): Promise<void> {
  if (!feed.units.some((u) => u.id === unitId)) throw new Error('找不到這個單位');
  const store = await load();
  if (store.followed[unitId]) return;
  const existing = feed.posts.filter((p) => p.unit_id === unitId).map((p) => p.id);
  await persist({
    followed: { ...store.followed, [unitId]: { followed_at: new Date().toISOString(), notify: false } },
    seen: [...new Set([...store.seen, ...existing])],
    notified: [...new Set([...store.notified, ...existing])],
  });
  emitChange();
}

export async function unfollowUnit(unitId: string): Promise<void> {
  const store = await load();
  if (!store.followed[unitId]) return;
  const followed = { ...store.followed };
  delete followed[unitId];
  await persist({ ...store, followed });
  emitChange();
}

/** 內部用：notifications.ts 會呼叫，UI 請用 core 匯出的 setUnitNotify */
export async function setUnitNotifyFlag(unitId: string, notify: boolean): Promise<void> {
  const store = await load();
  const rec = store.followed[unitId];
  if (!rec) throw new Error('請先追蹤這個單位');
  await persist({ ...store, followed: { ...store.followed, [unitId]: { ...rec, notify } } });
  emitChange();
}

export async function getNotifyingUnitIds(): Promise<string[]> {
  const { followed } = await load();
  return Object.keys(followed).filter((id) => followed[id].notify);
}

// ── 動態牆 ───────────────────────────────────
function attach(post: UnitPost, units: Map<string, FollowableUnit>, recs: Map<string, Recommendation>, seen: Set<string>): UnitFeedItem | null {
  const unit = units.get(post.unit_id);
  if (!unit) return null;
  return { post, unit, is_new: !seen.has(post.id), recommendation: post.announcement_id ? (recs.get(post.announcement_id) ?? null) : null };
}

/**
 * 追蹤中單位的公告，由新到舊。機會類公告附上 recommendation（符合狀態與推薦原因）。
 * 沒有追蹤任何單位時回傳空陣列（UI 請引導使用者去追蹤）。
 */
export async function getUnitFeed(options: UnitFeedOptions = {}): Promise<UnitFeedItem[]> {
  const store = await load();
  const followedIds = new Set(Object.keys(store.followed));
  const units = new Map(getUnits().map((u) => [u.id, u]));
  const seen = new Set(store.seen);
  const recs = new Map((await getRecommendations({ includeIneligible: true, includeExpired: true })).map((r) => [r.announcement.id, r]));
  await getAnnouncements(); // 確保公告資料已載入
  const items = feed.posts
    .filter((p) => (options.unit_id ? p.unit_id === options.unit_id : followedIds.has(p.unit_id)))
    .filter((p) => !options.opportunities_only || p.announcement_id)
    .sort(byNewest)
    // 同一則公告發布在多個追蹤單位時只顯示一次
    .filter((p, i, arr) => options.unit_id || arr.findIndex((q) => q.id === p.id) === i)
    .map((p) => attach(p, units, recs, seen))
    .filter((x): x is UnitFeedItem => x !== null);
  return options.limit ? items.slice(0, options.limit) : items;
}

/** 把追蹤單位的貼文標為已讀（進入動態牆時呼叫） */
export async function markUnitPostsSeen(unitId?: string): Promise<void> {
  const store = await load();
  const ids = feed.posts.filter((p) => (unitId ? p.unit_id === unitId : !!store.followed[p.unit_id])).map((p) => p.id);
  const seen = new Set(store.seen);
  const before = seen.size;
  ids.forEach((id) => seen.add(id));
  if (seen.size !== before) {
    await persist({ ...store, seen: [...seen] });
    emitChange();
  }
}

/** 追蹤中、開了通知、而且還沒發過通知的貼文（notifications.ts 用來發新公告通知） */
export async function getUnnotifiedPosts(): Promise<{ post: UnitPost; unit: FollowableUnit }[]> {
  const store = await load();
  const seen = new Set(store.notified);
  const units = new Map(getUnits().map((u) => [u.id, u]));
  return feed.posts
    .filter((p) => {
      const rec = store.followed[p.unit_id];
      // 追蹤日前一天以前發布的舊貼文（例如資料晚到）不通知
      return rec?.notify && !seen.has(p.id) && p.published_at >= new Date(Date.parse(rec.followed_at) - 86400_000).toISOString().slice(0, 10);
    })
    .sort(byNewest)
    .flatMap((post) => {
      const unit = units.get(post.unit_id);
      return unit ? [{ post, unit }] : [];
    });
}

export async function markPostsNotified(ids: string[]): Promise<void> {
  if (!ids.length) return;
  const store = await load();
  await persist({ ...store, notified: [...new Set([...store.notified, ...ids])] });
}
