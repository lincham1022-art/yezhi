/**
 * React hooks：資料變動後自動重新整理。負責人：Claude Code
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { getFeedInfo, getRecommendation, getRecommendations, getSaved, getUpcomingDeadlines, type RecommendationOptions } from './announcements';
import { subscribe } from './events';
import { getCountdown } from './countdown';
import { getProfile } from './profile';
import { getAiStatus, getAnnouncementAdvice } from './advice';
import { getNotificationSettings } from './notifications';
import { getTracking } from './tracking';
import { getUnitFeed, getUnitStates } from './units';
import type { AiStatus, AnnouncementAdvice, Countdown, FeedInfo, NotificationSettings, Profile, Recommendation, TrackingItem, UnitFeedItem, UnitFeedOptions, UnitState } from './types';

export interface AsyncState<T> {
  data: T;
  loading: boolean;
  error: string | null;
  reload: () => void;
}

function useCoreQuery<T>(fn: () => Promise<T>, initial: T, deps: unknown[]): AsyncState<T> {
  const [data, setData] = useState<T>(initial);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const fnRef = useRef(fn);
  const callId = useRef(0);

  useEffect(() => {
    fnRef.current = fn;
  });

  /** 執行查詢；setState 只在非同步回呼中呼叫 */
  const load = useCallback(() => {
    const id = ++callId.current;
    fnRef
      .current()
      .then((v) => {
        if (id !== callId.current) return;
        setData(v);
        setError(null);
      })
      .catch((e: unknown) => {
        if (id !== callId.current) return;
        setError(e instanceof Error ? e.message : String(e));
      })
      .finally(() => {
        if (id === callId.current) setLoading(false);
      });
  }, []);

  /** 手動或資料變動時重新整理（顯示 loading） */
  const reload = useCallback(() => {
    setLoading(true);
    load();
  }, [load]);

  useEffect(() => {
    load();
    return subscribe(reload);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  return { data, loading, error, reload };
}

export function useRecommendations(options: RecommendationOptions = {}): AsyncState<Recommendation[]> {
  return useCoreQuery(() => getRecommendations(options), [], [options.includeExpired, options.includeIneligible, options.limit]);
}

export function useRecommendation(id: string): AsyncState<Recommendation | null> {
  return useCoreQuery(() => getRecommendation(id), null, [id]);
}

export function useUpcomingDeadlines(days = 14): AsyncState<Recommendation[]> {
  return useCoreQuery(() => getUpcomingDeadlines(days), [], [days]);
}

export function useSaved(): AsyncState<Recommendation[]> {
  return useCoreQuery(getSaved, [], []);
}

export function useProfile(): AsyncState<Profile | null> {
  return useCoreQuery<Profile | null>(getProfile, null, []);
}

export function useFeedInfo(): AsyncState<FeedInfo | null> {
  return useCoreQuery<FeedInfo | null>(getFeedInfo, null, []);
}

export function useTracking(id: string): AsyncState<TrackingItem | null> {
  return useCoreQuery(() => getTracking(id), null, [id]);
}

/**
 * 目前時間，每 intervalMs 更新一次（預設 1 分鐘）。列表畫面可共用一個 now 重算多個倒數。
 */
export function useNow(intervalMs = 60_000): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), intervalMs);
    return () => clearInterval(timer);
  }, [intervalMs]);
  return now;
}

/** 單一公告的即時倒數（每分鐘重算） */
export function useCountdown(deadline_at: string | null): Countdown {
  const now = useNow();
  return getCountdown(deadline_at, now);
}

/** 所有可追蹤單位與追蹤／通知狀態 */
export function useUnitStates(): AsyncState<UnitState[]> {
  return useCoreQuery<UnitState[]>(getUnitStates, [], []);
}

/** 動態牆：追蹤單位的公告（由新到舊） */
export function useUnitFeed(options: UnitFeedOptions = {}): AsyncState<UnitFeedItem[]> {
  const key = JSON.stringify(options);
  return useCoreQuery<UnitFeedItem[]>(() => getUnitFeed(options), [], [key]);
}

export function useNotificationSettings(): AsyncState<NotificationSettings | null> {
  return useCoreQuery<NotificationSettings | null>(getNotificationSettings, null, []);
}

/** 這則公告的 AI 建議（沒問過 = null；`stale` = 公告或需求改過） */
export function useAnnouncementAdvice(id: string): AsyncState<AnnouncementAdvice | null> {
  return useCoreQuery<AnnouncementAdvice | null>(() => getAnnouncementAdvice(id), null, [id]);
}

export function useAiStatus(): AsyncState<AiStatus | null> {
  return useCoreQuery<AiStatus | null>(getAiStatus, null, []);
}
