/**
 * Client-side data helpers (SWR) and URL-state hooks. Import ONLY from client components
 * ('use client'): it pulls in SWR hooks, which do not exist in the server build.
 * Server components should import formatters from '@/lib/format' instead (same functions).
 */
import useSWR, { preload, type SWRConfiguration } from 'swr';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useMemo, useState } from 'react';

export * from './format';

export class ApiFetchError extends Error {
  constructor(message: string, public status: number, public code?: string) { super(message); }
}

/** JSON fetcher: throws ApiFetchError with the API's `error` message on non-2xx. */
export async function fetcher<T = unknown>(url: string): Promise<T> {
  const r = await fetch(url);
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new ApiFetchError((j as { error?: string }).error ?? 'Request failed', r.status, (j as { code?: string }).code);
  return j as T;
}

/**
 * SWR with the site defaults: keepPreviousData (the old page stays visible while the next loads),
 * no refetch on focus, 30 s dedupe. Pass null to skip.
 */
export function useApi<T>(key: string | null, opts?: SWRConfiguration<T, ApiFetchError>) {
  return useSWR<T, ApiFetchError>(key, fetcher<T>, { keepPreviousData: true, revalidateOnFocus: false, dedupingInterval: 30000, ...opts });
}

/** Warm the SWR cache for an API URL (e.g. next page on hover). Safe to call repeatedly. */
export function prefetchApi(url: string) {
  return preload(url, fetcher).catch(() => undefined);
}

export type QueryValue = string | number | boolean | null | undefined;

/** {a:1, b:'', c:null} → "?a=1" (empty / null / false dropped; true → "1"). Returns "" when empty. */
export function buildQuery(params: Record<string, QueryValue>): string {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v == null || v === '' || v === false) continue;
    sp.set(k, v === true ? '1' : String(v));
  }
  const s = sp.toString();
  return s ? `?${s}` : '';
}

/** apiUrl('/api/flights', {dir:'arr', page:2}) → "/api/flights?dir=arr&page=2" */
export const apiUrl = (path: string, params: Record<string, QueryValue> = {}) => `${path}${buildQuery(params)}`;

/**
 * Applies a patch to search params and returns the query string (no leading "?").
 * null / '' / false removes a key. resetPage (default true) drops `page` unless the patch sets it.
 */
export function patchQuery(current: URLSearchParams | string, patch: Record<string, QueryValue>, opts: { resetPage?: boolean } = {}): string {
  const sp = new URLSearchParams(typeof current === 'string' ? current : current.toString());
  for (const [k, v] of Object.entries(patch)) {
    if (v == null || v === '' || v === false) sp.delete(k);
    else sp.set(k, v === true ? '1' : String(v));
  }
  if ((opts.resetPage ?? true) && !('page' in patch)) sp.delete('page');
  return sp.toString();
}

/** Keeps only `keys` from search params, e.g. to turn the page URL into an API key. */
export function pickQuery(sp: URLSearchParams, keys: readonly string[]): string {
  const out = new URLSearchParams();
  for (const k of keys) { const v = sp.get(k); if (v) out.set(k, v); }
  return out.toString();
}

/** URL state: read params, build hrefs, and replace the URL without scrolling. */
export function useQueryState() {
  const sp = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();
  const hrefWith = useCallback((patch: Record<string, QueryValue>, opts?: { resetPage?: boolean }) => {
    const qs = patchQuery(sp, patch, opts);
    return qs ? `${pathname}?${qs}` : pathname;
  }, [sp, pathname]);
  const set = useCallback((patch: Record<string, QueryValue>, opts?: { resetPage?: boolean }) => {
    router.replace(hrefWith(patch, opts), { scroll: false });
  }, [router, hrefWith]);
  return { sp, pathname, get: (k: string) => sp.get(k), hrefWith, set };
}

/**
 * Fetches `path` with the subset `keys` of the current page's search params.
 *   const { data, isLoading } = useApiFromUrl<FlightListResponse>('/api/flights', ['dir','gateway','q','page']);
 */
export function useApiFromUrl<T>(path: string, keys: readonly string[], opts?: SWRConfiguration<T, ApiFetchError>) {
  const sp = useSearchParams();
  const qs = useMemo(() => pickQuery(sp, keys), [sp, keys]);
  return useApi<T>(qs ? `${path}?${qs}` : path, opts);
}

/** Current time, refreshed every `intervalMs` (default 60 s) — for relative labels like "in 25 min". */
export function useNow(intervalMs = 60000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(t);
  }, [intervalMs]);
  return now;
}
