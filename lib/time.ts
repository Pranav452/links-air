/**
 * Isomorphic time-zone helpers. The whole site runs on one configurable clock (lib/site SITE_TIME_ZONE).
 * Safe to import from server and client code.
 */
import { SITE_TIME_ZONE } from './site';

export const TZ = SITE_TIME_ZONE;

const partsFmt = new Map<string, Intl.DateTimeFormat>();
function fmtFor(tz: string) {
  let f = partsFmt.get(tz);
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' });
    partsFmt.set(tz, f);
  }
  return f;
}

export interface ZonedParts { y: number; m: number; d: number; h: number; mi: number; s: number }

/** Wall-clock parts of an instant in a time zone. */
export function zonedParts(ms: number, tz = TZ): ZonedParts {
  const out: Record<string, number> = {};
  for (const p of fmtFor(tz).formatToParts(new Date(ms))) if (p.type !== 'literal') out[p.type] = Number(p.value);
  return { y: out.year, m: out.month, d: out.day, h: out.hour % 24, mi: out.minute, s: out.second };
}

/** Offset of a time zone from UTC at an instant, in minutes (e.g. India: +330, Dubai: +240). */
export function tzOffsetMin(ms: number, tz = TZ): number {
  const z = zonedParts(ms, tz);
  return Math.round((Date.UTC(z.y, z.m - 1, z.d, z.h, z.mi, z.s) - Math.floor(ms / 1000) * 1000) / 60000);
}

const pad = (n: number, w = 2) => String(n).padStart(w, '0');

/** ISO 8601 string with the zone's offset, e.g. "2026-12-02T14:05:00+01:00". */
export function toZonedIso(ms: number, tz = TZ): string {
  const off = tzOffsetMin(ms, tz);
  const z = zonedParts(ms, tz);
  const a = Math.abs(off);
  return `${z.y}-${pad(z.m)}-${pad(z.d)}T${pad(z.h)}:${pad(z.mi)}:${pad(z.s)}${off >= 0 ? '+' : '-'}${pad(Math.floor(a / 60))}:${pad(a % 60)}`;
}

/** Calendar date "YYYY-MM-DD" of an instant in a zone. */
export function zonedDate(ms: number, tz = TZ): string {
  const z = zonedParts(ms, tz);
  return `${z.y}-${pad(z.m)}-${pad(z.d)}`;
}

/** Today's date on the site clock. */
export const siteToday = (now = Date.now()) => zonedDate(now, TZ);

/**
 * Instant for a wall-clock time on a calendar date in a zone.
 * `minutes` may exceed 1440 or be negative (rolls into the next / previous day).
 */
export function zonedWallToMs(date: string, minutes: number, tz = TZ): number {
  const [y, m, d] = date.split('-').map(Number);
  const guess = Date.UTC(y, m - 1, d, 0, minutes);
  let ms = guess - tzOffsetMin(guess, tz) * 60000;
  const off2 = tzOffsetMin(ms, tz);
  if (guess - off2 * 60000 !== ms) ms = guess - off2 * 60000;
  return ms;
}

export const hhmmToMin = (s: string) => { const [h, m] = s.split(':').map(Number); return h * 60 + m; };

export function addDays(date: string, n: number): string {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

/** ISO weekday of a calendar date: 1 = Monday … 7 = Sunday. */
export function isoWeekday(date: string): number {
  const [y, m, d] = date.split('-').map(Number);
  const wd = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return wd === 0 ? 7 : wd;
}

export function daysBetween(a: string, b: string): number {
  const [y1, m1, d1] = a.split('-').map(Number), [y2, m2, d2] = b.split('-').map(Number);
  return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86400000);
}

export function isDateStr(s: string | null | undefined): s is string {
  if (!s || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const [y, m, d] = s.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1, d));
  return t.getUTCFullYear() === y && t.getUTCMonth() === m - 1 && t.getUTCDate() === d;
}

export const WEEKDAY_SHORT = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
