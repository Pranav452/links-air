/**
 * Pure helpers shared by the server page and the client board (no hooks, no 'use client').
 * The API key is built the same way on both sides so SSR data can seed the SWR cache.
 */
export const FLIGHT_PARAMS = ['dir', 'gateway', 'date', 'kind', 'airline', 'q', 'consol', 'status'] as const;
/** Filters the user can clear (everything except the direction tab). */
export const CLEARABLE = ['gateway', 'date', 'kind', 'airline', 'q', 'consol', 'status', 'page'] as const;

/** "/api/flights?dir=arr&gateway=MXP&page=2": fixed param order so keys are comparable. `page` null = no page param. */
export function flightKey(sp: URLSearchParams, page: number | null): string {
  const out = new URLSearchParams();
  for (const k of FLIGHT_PARAMS) { const v = sp.get(k); if (v) out.set(k, v); }
  if (page != null) out.set('page', String(page));
  const s = out.toString();
  return s ? `/api/flights?${s}` : '/api/flights';
}

/** Query string (no "?") of the board filters, used to remember the board when opening a flight. */
export function boardQuery(sp: URLSearchParams): string {
  const out = new URLSearchParams();
  for (const k of [...FLIGHT_PARAMS, 'page']) { const v = sp.get(k); if (v) out.set(k, v); }
  return out.toString();
}

/** Validates the `back` param of the detail page: only known keys, short values. Returns "" when nothing usable. */
export function sanitizeBack(raw: string | undefined): string {
  if (!raw) return '';
  const src = new URLSearchParams(raw.slice(0, 300));
  const out = new URLSearchParams();
  for (const k of [...FLIGHT_PARAMS, 'page']) { const v = src.get(k); if (v && v.length <= 80) out.set(k, v); }
  return out.toString();
}
