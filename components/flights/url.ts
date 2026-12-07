'use client';
/**
 * URL state for the board. Writes with history.replaceState (no server round trip: the board reads
 * /api/flights through SWR), and useSearchParams follows. A patch value of null/''/false removes the key.
 */
import { useSearchParams } from 'next/navigation';
import { useCallback } from 'react';
import { patchQuery, type QueryValue } from '@/lib/client';

export function useBoardUrl() {
  const sp = useSearchParams();
  const set = useCallback((patch: Record<string, QueryValue>, opts?: { resetPage?: boolean }) => {
    const qs = patchQuery(window.location.search, patch, opts);
    window.history.replaceState(null, '', qs ? `${window.location.pathname}?${qs}` : window.location.pathname);
  }, []);
  return { sp, set };
}
