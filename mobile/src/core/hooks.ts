/**
 * React hooks：資料變動後自動重新整理。負責人：Claude Code
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { getFeedInfo, getRecommendation, getRecommendations, getSaved, getUpcomingDeadlines, type RecommendationOptions } from './announcements';
import { subscribe } from './events';
import { getProfile } from './profile';
import type { FeedInfo, Profile, Recommendation } from './types';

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
