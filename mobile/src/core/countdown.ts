/**
 * 截止倒數（純函式，規則見 API_CONTRACT.md §4.3）
 * 負責人：Claude Code
 */
import type { Countdown } from './types';

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

export function getCountdown(deadline_at: string | null, now: Date = new Date()): Countdown {
  if (!deadline_at) {
    return { urgency: 'none', days_left: null, hours_left: null, label: '無截止日' };
  }
  const deadline = new Date(deadline_at).getTime();
  if (Number.isNaN(deadline)) {
    return { urgency: 'none', days_left: null, hours_left: null, label: '無截止日' };
  }
  const diff = deadline - now.getTime();
  const days_left = Math.floor(diff / DAY);
  const hours_left = Math.floor(diff / HOUR);

  if (diff <= 0) {
    return { urgency: 'expired', days_left, hours_left, label: '已截止' };
  }
  const urgency = days_left <= 3 ? 'urgent' : days_left <= 7 ? 'soon' : 'normal';
  let label: string;
  if (days_left >= 1) label = `剩 ${days_left} 天`;
  else if (hours_left >= 1) label = `剩 ${hours_left} 小時`;
  else label = '剩不到 1 小時';
  return { urgency, days_left, hours_left, label };
}
