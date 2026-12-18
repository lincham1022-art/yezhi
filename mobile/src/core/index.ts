/**
 * 葉知 核心公開介面 — UI 只能從這裡匯入（規格：API_CONTRACT.md §5）
 * 負責人：Claude Code
 */
import * as SecureStore from 'expo-secure-store';
import { emitChange } from './events';
import { getAnnouncements, resetAnnouncementCaches } from './announcements';
import { emptyProfile, replaceProfile, resetProfileCache, getProfile } from './profile';
import { API_KEY_STORE_KEY } from './config';
import { removeAllOwnKeys } from './storage';
import { cancelAllReminders, initNotifications } from './notifications';
import { resetTrackingCache } from './tracking';
import { loadCachedUnits, resetFollowCache } from './units';
import { refreshFeed } from './update';
import { MOCK_PROFILE } from '../mock/demo.mock';

export * from './types';
export { LABELS, gradeLabel } from './labels';
export { getCountdown } from './countdown';
export { isProfileEmpty } from './matching';
export {
  getAnnouncements,
  getAnnouncement,
  getFeedInfo,
  getRecommendations,
  getRecommendation,
  getUpcomingDeadlines,
  getImportantChanges,
  markChangesSeen,
  searchAnnouncements,
  getSaved,
  isSaved,
  toggleSaved,
  getOptions,
  type RecommendationOptions,
} from './announcements';
export { getProfile, saveSensitiveProfile, saveNonSensitiveProfile, emptyProfile } from './profile';
export {
  useRecommendations,
  useRecommendation,
  useUpcomingDeadlines,
  useSaved,
  useProfile,
  useFeedInfo,
  useTracking,
  useUnitStates,
  useUnitFeed,
  useNotificationSettings,
  useAnnouncementAdvice,
  useAiStatus,
  useNow,
  useCountdown,
  type AsyncState,
} from './hooks';
export { getTracking, updateTracking } from './tracking';
export { refreshFeed } from './update';
export { getUnits, getUnitStates, isFollowing, followUnit, unfollowUnit, getUnitFeed, markUnitPostsSeen, setUnitsFeed } from './units';
export {
  getNotificationSettings,
  saveNotificationSettings,
  setUnitNotify,
  sendTestNotification,
  checkUnitUpdates,
  getScheduledReminders,
  onNotificationTap,
  type NotificationTarget,
} from './notifications';
export { getAiSettings, saveAiSettings, setApiKey, hasApiKey, deleteApiKey, previewAiPayload, analyzeNeeds, clearAiFilters } from './ai';
export { DEFAULT_AI_MODEL, AI_PRIVACY_NOTICE } from './ai-gemini';
export type { AiProgress } from './ai-gemini';
export { getAiStatus, previewAdvicePayload, askAboutAnnouncement, getAnnouncementAdvice, clearAnnouncementAdvice } from './advice';
export { ADVICE_REMINDER } from './advice-gemini';
export { subscribe } from './events';


/** 由根 _layout.tsx 呼叫：預先載入本機資料 */
export async function initCore(): Promise<void> {
  await Promise.all([getAnnouncements(), getProfile(), loadCachedUnits()]);
  // 通知失敗（例如沒有權限）不應該影響 App 其他功能
  await initNotifications().catch((e) => console.warn('[core] 通知初始化失敗', e));
  // 背景下載最新公告（不等待；失敗就繼續用本機資料）
  refreshFeed().catch((e) => console.warn('[core] 更新失敗', e));
}

/** 一鍵清除本機所有資料（個人資料、收藏、快取、API key） */
export async function clearAllData(): Promise<void> {
  await removeAllOwnKeys();
  try {
    await SecureStore.deleteItemAsync(API_KEY_STORE_KEY);
  } catch {
    // 沒有存過 key 時忽略
  }
  await cancelAllReminders();
  resetAnnouncementCaches();
  resetFollowCache();
  resetProfileCache();
  resetTrackingCache();
  emitChange();
}

/**
 * 【Demo 用】載入「示範條件」（資工系大三、想讀研究所、對 AI 有興趣、不想面試、平均 85 分）。
 * 這是示範用的條件，不是真人資料。
 * 會覆寫目前的個人資料。正式畫面請勿預設呼叫。
 */
export async function loadDemoProfile(): Promise<void> {
  await replaceProfile({ ...emptyProfile(), ...MOCK_PROFILE, updated_at: new Date().toISOString() });
}
