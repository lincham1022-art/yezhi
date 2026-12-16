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
import { resetTrackingCache } from './tracking';
import { MOCK_PROFILE } from '../mock/demo.mock';

export * from './types';
export { LABELS, gradeLabel } from './labels';
export { getCountdown } from './countdown';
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
  useNow,
  useCountdown,
  type AsyncState,
} from './hooks';
export { getTracking, updateTracking } from './tracking';
export { getAiSettings, saveAiSettings, setApiKey, hasApiKey, deleteApiKey, previewAiPayload, analyzeNeeds, clearAiFilters } from './ai';
export { DEFAULT_AI_MODEL, AI_PRIVACY_NOTICE } from './ai-gemini';
export { subscribe } from './events';


/** 由根 _layout.tsx 呼叫：預先載入本機資料 */
export async function initCore(): Promise<void> {
  await Promise.all([getAnnouncements(), getProfile()]);
}

/** 一鍵清除本機所有資料（個人資料、收藏、快取、API key） */
export async function clearAllData(): Promise<void> {
  await removeAllOwnKeys();
  try {
    await SecureStore.deleteItemAsync(API_KEY_STORE_KEY);
  } catch {
    // 沒有存過 key 時忽略
  }
  // TODO（通知功能完成後）：取消所有已排程的本機通知
  resetAnnouncementCaches();
  resetProfileCache();
  resetTrackingCache();
  emitChange();
}

/**
 * 【開發／Demo 用】載入模擬的 Demo 人物（資工系大三、想讀研究所、對 AI 有興趣、不想面試）。
 * 會覆寫目前的個人資料。正式畫面請勿預設呼叫。
 */
export async function loadDemoProfile(): Promise<void> {
  await replaceProfile({ ...emptyProfile(), ...MOCK_PROFILE, updated_at: new Date().toISOString() });
}
