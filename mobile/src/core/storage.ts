/**
 * 本機儲存（AsyncStorage，JSON）。API key 不放這裡，放 SecureStore。
 * 負責人：Claude Code
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { STORAGE_PREFIX } from './config';

export const KEYS = {
  profile: 'profile',
  saved: 'saved',
  seenChanges: 'seen_changes',
  feedCache: 'feed_cache',
  feedCheckedAt: 'feed_checked_at',
  settings: 'settings',
  tracking: 'tracking',
  follows: 'follows',
  unitsCache: 'units_cache',
  advice: 'announcement_advice',
  aiSettings: 'ai_settings',
  notificationSettings: 'notification_settings',
} as const;

export async function readJson<T>(key: string, fallback: T): Promise<T> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_PREFIX + key);
    return raw == null ? fallback : (JSON.parse(raw) as T);
  } catch {
    return fallback;
  }
}

export async function writeJson(key: string, value: unknown): Promise<void> {
  await AsyncStorage.setItem(STORAGE_PREFIX + key, JSON.stringify(value));
}

/** 刪除本 App 寫入的所有 AsyncStorage 資料 */
export async function removeAllOwnKeys(): Promise<void> {
  const keys = await AsyncStorage.getAllKeys();
  const own = keys.filter((k) => k.startsWith(STORAGE_PREFIX));
  if (own.length) await AsyncStorage.multiRemove(own);
}
