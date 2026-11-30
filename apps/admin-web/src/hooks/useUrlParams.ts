import { useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';

/**
 * The page tab kept in `?tab=`, limited to the tabs the page offers: an unknown or unavailable value
 * (an old link, a tab the role cannot see) falls back instead of rendering an empty page.
 */
export function useTabParam<T extends string>(allowed: readonly T[], fallback: T, { replace = true } = {}): [T, (tab: T) => void] {
  const [params, setParams] = useSearchParams();
  const raw = params.get('tab');
  const tab = allowed.includes(raw as T) ? (raw as T) : fallback;
  const setTab = useCallback((next: T) => setParams({ tab: next }, { replace }), [setParams, replace]);
  return [tab, setTab];
}

/** Query-string filters: read with `params.get`, write with `setParam` (an empty value removes the parameter). */
export function useQueryParams(): [URLSearchParams, (key: string, value: string) => void] {
  const [params, setParams] = useSearchParams();
  const setParam = useCallback((key: string, value: string) => setParams(prev => {
    const next = new URLSearchParams(prev);
    if (value) next.set(key, value); else next.delete(key);
    return next;
  }, { replace: true }), [setParams]);
  return [params, setParam];
}
