/** JSON response helpers for route handlers (server only). */
import { isUnavailable } from './source/errors';

export const CACHE = {
  /** Live-ish data: flights, tracking, stats. */
  short: 'public, s-maxage=30, stale-while-revalidate=60',
  /** Slow-moving lists: operators, consol services. */
  long: 'public, s-maxage=3600, stale-while-revalidate=86400',
  none: 'no-store',
} as const;

export function json(data: unknown, opts: { cache?: keyof typeof CACHE; status?: number } = {}): Response {
  const { cache = 'short', status = 200 } = opts;
  return Response.json(data, { status, headers: { 'Cache-Control': status >= 400 ? CACHE.none : CACHE[cache] } });
}

export const jsonError = (status: number, error: string, code?: string) => json(code ? { error, code } : { error }, { status });

/**
 * Wraps a route handler: when the live source has no data yet (database unreachable before the first
 * snapshot), answers 503 { code: 'unavailable' } instead of a 500.
 */
export function guarded<A extends unknown[]>(fn: (...args: A) => Promise<Response>): (...args: A) => Promise<Response> {
  return async (...args: A) => {
    try {
      return await fn(...args);
    } catch (e) {
      if (isUnavailable(e)) return jsonError(503, 'Live data is temporarily unavailable. Please try again in a minute.', 'unavailable');
      throw e;
    }
  };
}
