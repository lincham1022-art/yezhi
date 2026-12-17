/**
 * 公告資料更新：下載靜態 JSON（GitHub Pages）→ 驗證 → 存本機快取 → 比對新公告 → 發追蹤單位通知。
 * 負責人：Claude Code
 *
 * - 下載任何一步失敗都沿用目前的資料（快取或內建），不會讓 App 壞掉。
 * - 只下載公開資料；不傳送任何個人資料。下載仍會讓伺服器看到 IP 等連線紀錄（不是「完全匿名」）。
 */
import { getCurrentFeed, setRemoteFeed } from './announcements';
import { getFeedBaseUrl } from './config';
import { checkUnitUpdates } from './notifications';
import { KEYS, writeJson } from './storage';
import { getUnitsFeedMeta, isUnitsFeed, saveUnitsFeed } from './units';
import type { AnnouncementFeed, RefreshResult } from './types';

const TIMEOUT_MS = 15_000;

async function getJson(url: string): Promise<unknown> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(url, { signal: controller.signal, headers: { Accept: 'application/json' } });
    if (!res.ok) throw new Error(`伺服器回應 ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

export function isAnnouncementFeed(x: unknown): x is AnnouncementFeed {
  const f = x as AnnouncementFeed | null;
  return (
    !!f &&
    f.schema_version === '1.0' &&
    typeof f.generated_at === 'string' &&
    Array.isArray(f.announcements) &&
    f.announcements.every((a) => a && typeof a.id === 'string' && typeof a.title === 'string' && a.eligibility && a.source && typeof a.source.url === 'string')
  );
}

/** 比對新舊公告資料：新增的 ID 與內容有變動的 ID（以 content_hash 判斷） */
export function diffFeeds(oldFeed: AnnouncementFeed, next: AnnouncementFeed): { added: string[]; changed: string[] } {
  const before = new Map(oldFeed.announcements.map((a) => [a.id, a.content_hash]));
  const added: string[] = [];
  const changed: string[] = [];
  for (const a of next.announcements) {
    if (!before.has(a.id)) added.push(a.id);
    else if (before.get(a.id) !== a.content_hash) changed.push(a.id);
  }
  return { added, changed };
}

let inFlight: Promise<RefreshResult> | null = null;

/** 下載最新公告與單位資料。App 啟動時自動呼叫一次；畫面也可以做下拉更新。同時只會有一個下載。 */
export function refreshFeed(): Promise<RefreshResult> {
  if (!inFlight) inFlight = doRefresh().finally(() => (inFlight = null));
  return inFlight;
}

async function doRefresh(): Promise<RefreshResult> {
  const base = getFeedBaseUrl();
  if (!base) return { ok: false, added: [], changed: [], error: '尚未設定更新來源，使用內建資料' };
  try {
    const [annRaw, unitsRaw] = await Promise.all([getJson(`${base}/announcements.json`), getJson(`${base}/units.json`).catch(() => null)]);
    if (!isAnnouncementFeed(annRaw)) throw new Error('下載的公告資料格式不正確，已忽略');

    const current = await getCurrentFeed();
    const { added, changed } = diffFeeds(current, annRaw);
    // 不要用比目前舊的資料覆蓋（例如 CDN 還沒更新）
    const newer = annRaw.generated_at > current.generated_at;
    if (newer) await setRemoteFeed(annRaw);

    let newPosts = 0;
    if (isUnitsFeed(unitsRaw) && unitsRaw.generated_at > getUnitsFeedMeta().generated_at) {
      const known = new Set(getUnitsFeedMeta().posts.map((p) => p.id));
      newPosts = unitsRaw.posts.filter((p) => !known.has(p.id)).length;
      await saveUnitsFeed(unitsRaw);
    }
    await writeJson(KEYS.feedCheckedAt, new Date().toISOString());

    // 下載後比對新公告 → 追蹤單位（且開了通知）的新貼文發通知。通知失敗不影響更新結果。
    await checkUnitUpdates().catch((e) => console.warn('[update] 新公告通知失敗', e));
    return { ok: true, added: newer ? added : [], changed: newer ? changed : [], error: null, new_posts: newPosts, updated: newer || newPosts > 0 };
  } catch (e) {
    const msg = e instanceof Error && e.name === 'AbortError' ? '連線逾時' : e instanceof Error ? e.message : '未知錯誤';
    return { ok: false, added: [], changed: [], error: `更新失敗（${msg}），繼續使用目前的資料` };
  }
}
