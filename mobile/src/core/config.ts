/**
 * 核心設定。負責人：Claude Code
 */

/** 是否把模擬公告混入資料（真實公告足夠後改為 false，或由設定頁切換） */
export const INCLUDE_MOCK_DEFAULT = true;

/** 靜態 JSON 發布網址。尚未決定發布位置前為 null（只用內建資料） */
export const FEED_URL: string | null = null;

/** SecureStore 中使用者 API key 的名稱 */
export const API_KEY_STORE_KEY = 'yezhi_user_api_key';

/** AsyncStorage key 前綴 */
export const STORAGE_PREFIX = 'yezhi:';
