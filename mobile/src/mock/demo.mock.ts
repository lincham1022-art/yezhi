/**
 * 【模擬資料】Demo 用的模擬公告與模擬個人檔案
 *
 * 負責人：Claude Code
 * 媒合結果請用 @/core 的 getRecommendations() 等函式即時計算（已移除手寫的 MOCK_MATCHES）。
 * Demo 人物可用 @/core 的 loadDemoProfile() 載入到本機。
 */
import type { AnnouncementFeed, Profile } from '@/core/types';
import feedJson from './announcements.mock.json';

export const IS_MOCK = true as const;

export const MOCK_FEED = feedJson as AnnouncementFeed;

/** Demo 主線人物（模擬）：資工系大三、想讀研究所、對 AI 有興趣、不想面試 */
export const MOCK_PROFILE: Profile = {
  sensitive: {
    name: null,
    student_id: null,
    economic_status: [],
    identities: [],
    avg_score: 85,
  },
  nonSensitive: {
    college: '資訊學院',
    department: '資訊工程學系',
    degree: 'bachelor',
    grade: 3,
    interests: ['AI', '程式設計'],
    goals: ['graduate_school'],
    preferences: { avoid_interview: true, prefer_online: false, team: 'any' },
    free_text: '',
  },
  aiFilters: null,
  updated_at: '2026-12-16T20:00:00+08:00',
};
