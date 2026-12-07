/**
 * Isomorphic formatters. All times render in the site time zone (lib/site SITE_TIME_ZONE) regardless of the viewer's zone,
 * so server and client output match (no hydration mismatch) — except fmtRelative, which
 * depends on "now": render it in a client component or pass the same `now` on both sides.
 *
 * Server components import from here; client components may also use the re-exports in lib/client.
 */
import { TZ } from './time';

const cache = new Map<string, Intl.DateTimeFormat>();
function dtf(key: string, opts: Intl.DateTimeFormatOptions, tz: string = TZ) {
  const k = `${tz}|${key}`;
  let f = cache.get(k);
  if (!f) { f = new Intl.DateTimeFormat('en-GB', { timeZone: tz, ...opts }); cache.set(k, f); }
  return f;
}
type When = string | number | Date | null | undefined;
const toDate = (v: When): Date | null => {
  if (v == null || v === '') return null;
  if (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v)) return new Date(`${v}T12:00:00Z`); // calendar date: formatted in UTC so it never shifts with the site zone
  const d = v instanceof Date ? v : new Date(v);
  return Number.isNaN(d.getTime()) ? null : d;
};

/** "14:05" */
export function fmtTime(v: When): string {
  const d = toDate(v);
  return d ? dtf('t', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(d) : '—';
}

/** "Wed 2 Dec" (add year: "Wed 2 Dec 2026"). Accepts ISO timestamps or "YYYY-MM-DD". */
export function fmtDate(v: When, opts: { year?: boolean; weekday?: boolean } = {}): string {
  const d = toDate(v);
  if (!d) return '—';
  const { year = false, weekday = true } = opts;
  const calendarDay = typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);
  return dtf(`d${+year}${+weekday}`, { day: 'numeric', month: 'short', ...(year ? { year: 'numeric' } : {}), ...(weekday ? { weekday: 'short' } : {}) }, calendarDay ? 'UTC' : TZ).format(d).replace(',', '');
}

/** "2 Dec, 14:05" */
export function fmtDateTime(v: When): string {
  const d = toDate(v);
  return d ? `${dtf('dm', { day: 'numeric', month: 'short' }).format(d)}, ${fmtTime(d)}` : '—';
}

/**
 * Date and time, or only the date when the time is not known (live ERP data has dates only):
 * "2 Dec, 14:05" or "2 Dec". Never shows a made-up 00:00.
 */
export function fmtWhen(v: When, timeKnown = true): string {
  return timeKnown ? fmtDateTime(v) : fmtDate(v, { weekday: false });
}

/** "14:05", or "time TBC" when only the date is known. */
export function fmtTimeOr(v: When, timeKnown = true, unknown = 'time TBC'): string {
  return timeKnown ? fmtTime(v) : v ? unknown : '—';
}

/** "in 25 min", "in 3 h 10 min", "12 min ago", "now", "in 2 days". */
export function fmtRelative(v: When, now: number = Date.now()): string {
  const d = toDate(v);
  if (!d) return '—';
  const diff = Math.round((d.getTime() - now) / 60000);
  const a = Math.abs(diff);
  if (a < 1) return 'now';
  let s: string;
  if (a < 60) s = `${a} min`;
  else if (a < 48 * 60) { const h = Math.floor(a / 60), m = a % 60; s = m ? `${h} h ${m} min` : `${h} h`; }
  else s = `${Math.round(a / 1440)} days`;
  return diff > 0 ? `in ${s}` : `${s} ago`;
}

/** Difference in minutes between two instants (b − a). */
export const minutesBetween = (a: When, b: When) => {
  const x = toDate(a), y = toDate(b);
  return x && y ? Math.round((y.getTime() - x.getTime()) / 60000) : null;
};

export const fmtNum = (v: number | null | undefined, dec = 0) =>
  v == null || Number.isNaN(v) ? '—' : v.toLocaleString('en-GB', { minimumFractionDigits: dec, maximumFractionDigits: dec });

/** "12,340 kg" */
export const fmtKg = (v: number | null | undefined) => (v == null ? '—' : `${fmtNum(v)} kg`);

/** 12340 → "12.3 t" */
export const fmtTonnes = (kg: number | null | undefined, dec = 1) => (kg == null ? '—' : `${fmtNum(kg / 1000, dec)} t`);

export const fmtPct = (v: number | null | undefined, dec = 0) => (v == null ? '—' : `${fmtNum(v, dec)}%`);

/** "Mumbai (BOM)" */
export const fmtAirport = (a: { iata: string; city: string } | null | undefined) => (a ? `${a.city} (${a.iata})` : '—');
