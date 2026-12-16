/**
 * 申請進度追蹤（本機；申請紀錄屬敏感資料，永遠不送出）
 * 負責人：Claude Code
 *
 * 收藏清單（saved）仍是唯一的「是否收藏」來源；TrackingItem 只在已收藏時存在。
 */
import { emitChange } from './events';
import { KEYS, readJson, writeJson } from './storage';
import type { TrackingItem, TrackingStatus } from './types';

type TrackingMap = Record<string, TrackingItem>;

let cache: TrackingMap | null = null;

async function load(): Promise<TrackingMap> {
  if (!cache) cache = await readJson<TrackingMap>(KEYS.tracking, {});
  return cache;
}

async function persist(map: TrackingMap): Promise<void> {
  cache = map;
  await writeJson(KEYS.tracking, map);
}

/** 內部用：收藏時建立追蹤項目 */
export async function ensureTracking(id: string): Promise<void> {
  const map = await load();
  if (!map[id]) await persist({ ...map, [id]: { announcement_id: id, saved_at: new Date().toISOString(), status: 'saved', note: '' } });
}

/** 內部用：取消收藏時刪除追蹤項目（含備註） */
export async function removeTracking(id: string): Promise<void> {
  const map = await load();
  if (map[id]) {
    const next = { ...map };
    delete next[id];
    await persist(next);
  }
}

export async function getTracking(id: string): Promise<TrackingItem | null> {
  return (await load())[id] ?? null;
}

/**
 * 更新申請進度或備註。UI 只應在已收藏的公告上提供此操作；
 * 舊版收藏（此功能加入前收藏的）沒有追蹤項目時會自動建立。
 */
export async function updateTracking(id: string, patch: Partial<Pick<TrackingItem, 'status' | 'note'>>): Promise<void> {
  const map = await load();
  const cur = map[id] ?? { announcement_id: id, saved_at: new Date().toISOString(), status: 'saved' as TrackingStatus, note: '' };
  const status: TrackingStatus = patch.status ?? cur.status;
  await persist({ ...map, [id]: { ...cur, status, note: patch.note ?? cur.note } });
  emitChange();
}

export function resetTrackingCache(): void {
  cache = null;
}
