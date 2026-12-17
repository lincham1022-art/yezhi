/**
 * 核心設定。負責人：Claude Code
 */
import Constants from 'expo-constants';

/** 是否把模擬公告混入資料（真實公告足夠後改為 false，或由設定頁切換） */
export const INCLUDE_MOCK_DEFAULT = true;

/**
 * 靜態 JSON 發布網址（GitHub Pages）。寫在 app.json 的 expo.extra.feedBaseUrl，
 * 例如 "https://<帳號>.github.io/<repo>"（結尾不加斜線）。未設定 = 只用內建資料，不連網下載。
 */
export function getFeedBaseUrl(): string | null {
  const v = (Constants.expoConfig?.extra as { feedBaseUrl?: unknown } | undefined)?.feedBaseUrl;
  return typeof v === 'string' && /^https:\/\//.test(v) ? v.replace(/\/+$/, '') : null;
}

/** SecureStore 中使用者 API key 的名稱 */
export const API_KEY_STORE_KEY = 'yezhi_user_api_key';

/** AsyncStorage key 前綴 */
export const STORAGE_PREFIX = 'yezhi:';
