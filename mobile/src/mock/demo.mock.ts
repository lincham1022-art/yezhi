/**
 * 【示範資料】Demo 用的示範條件（不是真人資料）。模擬公告已於 12/18 移除，App 只使用真實公告。
 *
 * 負責人：Claude Code
 * 媒合結果請用 @/core 的 getRecommendations() 等函式即時計算。
 * 示範條件可用 @/core 的 loadDemoProfile() 載入到本機（畫面上顯示為「載入示範條件」）。
 */
import type { Profile } from '@/core/types';

export const IS_MOCK = true as const;

/** 示範條件（模擬，非真人）：資工系大三、想讀研究所、對 AI 有興趣、不想面試 */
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
