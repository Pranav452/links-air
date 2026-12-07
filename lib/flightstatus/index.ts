/**
 * Optional flight-status overlay for live mode (server only).
 *
 * Provider: AirLabs when AIRLABS_API_KEY is set (preferred), else AeroDataBox when AERODATABOX_API_KEY is set
 * (AERODATABOX_HOST picks RapidAPI or API.market), else none: the site then shows ERP dates only.
 *
 * Budget rules (built for free tiers, ~5 Links flights a week):
 * - A flight is only looked up from 12 h before its ERP flight date until 12 h after its ERP arrival date.
 * - Each (flight, date, gateway) result is cached in memory: 60 min when found, 15 min when not found / failed.
 * - Calls are capped per day (FLIGHT_STATUS_MAX_CALLS_PER_DAY, default 12) and per month
 *   (FLIGHT_STATUS_MAX_CALLS_PER_MONTH, default 350 for AirLabs, 190 for AeroDataBox = 380 of its 400 free units).
 *   Counters live in memory and in .data/flightstatus-usage.json so restarts do not reset them.
 * - A page waits at most ~4 s for lookups; slower ones finish in the background and fill the cache.
 * Everything fails soft: on any problem the ERP-only view is shown.
 */
import 'server-only';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { siteToday, zonedWallToMs } from '../time';
import { aeroDataBox } from './aerodatabox';
import { airLabs } from './airlabs';
import type { StatusProvider, StatusQuery, StatusResult } from './types';

export type { StatusQuery, StatusResult } from './types';

const HOUR = 3600_000;
const OK_TTL = 60 * 60_000;
const FAIL_TTL = 15 * 60_000;
const WINDOW = 12 * HOUR;
const CONCURRENCY = 2;
const FETCH_TIMEOUT = 8000;

function makeProvider(): StatusProvider | null {
  const env = process.env;
  if (env.AIRLABS_API_KEY?.trim()) return airLabs(env.AIRLABS_API_KEY.trim());
  if (env.AERODATABOX_API_KEY?.trim()) return aeroDataBox(env.AERODATABOX_API_KEY.trim(), env.AERODATABOX_HOST?.trim());
  return null;
}

const provider = makeProvider();

/** Name of the configured provider (for attribution), or null when the overlay is off. */
export const flightStatusProvider: string | null = provider?.name ?? null;

const intEnv = (v: string | undefined, d: number) => {
  const n = Number.parseInt(v ?? '', 10);
  return Number.isFinite(n) && n >= 0 ? n : d;
};
const MAX_DAY = intEnv(process.env.FLIGHT_STATUS_MAX_CALLS_PER_DAY, 12);
const MAX_MONTH = intEnv(process.env.FLIGHT_STATUS_MAX_CALLS_PER_MONTH, provider?.defaultMonthlyCalls ?? 350);
const USAGE_FILE = path.join(process.cwd(), '.data', 'flightstatus-usage.json');

interface Usage { day: string; dayCalls: number; month: string; monthCalls: number }
interface Entry { at: number; ttl: number; result: StatusResult | null }
interface State {
  cache: Map<string, Entry>;
  inflight: Map<string, Promise<StatusResult | null>>;
  queue: (() => void)[];
  running: number;
  usage: Usage | null;
  usageLoad: Promise<Usage> | null;
  warned: Set<string>;
}

declare global {
  var __linksFlightStatus: State | undefined;
}
const S: State = (globalThis.__linksFlightStatus ??= { cache: new Map(), inflight: new Map(), queue: [], running: 0, usage: null, usageLoad: null, warned: new Set() });

export const statusKey = (q: StatusQuery) => `${q.flightNo}|${q.date}|${q.arrIata}`;

/** True while `now` is within 12 h before the flight date … 12 h after the arrival date (site time zone). */
export function inLookupWindow(depDate: string, arrDate: string, now = Date.now()): boolean {
  const from = zonedWallToMs(depDate <= arrDate ? depDate : arrDate, 0) - WINDOW;
  const to = zonedWallToMs(arrDate >= depDate ? arrDate : depDate, 1440) + WINDOW;
  return now >= from && now <= to;
}

/* ───────── usage counters (memory + .data file) ───────── */

function periods(now = Date.now()) {
  const day = siteToday(now);
  return { day, month: day.slice(0, 7) };
}

async function loadUsage(): Promise<Usage> {
  if (S.usage) return S.usage;
  S.usageLoad ??= (async () => {
    let u: Usage = { ...periods(), dayCalls: 0, monthCalls: 0 };
    try {
      const j = JSON.parse(await readFile(USAGE_FILE, 'utf8')) as Partial<Usage>;
      if (typeof j.day === 'string' && typeof j.month === 'string') u = { day: j.day, month: j.month, dayCalls: Number(j.dayCalls) || 0, monthCalls: Number(j.monthCalls) || 0 };
    } catch { /* no file yet */ }
    S.usage = u;
    return u;
  })();
  return S.usageLoad;
}

function roll(u: Usage) {
  const p = periods();
  if (u.day !== p.day) { u.day = p.day; u.dayCalls = 0; }
  if (u.month !== p.month) { u.month = p.month; u.monthCalls = 0; }
}

async function saveUsage(u: Usage) {
  try {
    await mkdir(path.dirname(USAGE_FILE), { recursive: true });
    await writeFile(USAGE_FILE, JSON.stringify(u), 'utf8');
  } catch { /* read-only file system: counters stay in memory */ }
}

/** Reserves one call against the daily and monthly caps; false when the budget is spent. */
async function takeBudget(): Promise<boolean> {
  const u = await loadUsage();
  roll(u);
  if (u.dayCalls >= MAX_DAY || u.monthCalls >= MAX_MONTH) {
    const k = `cap|${u.day}`;
    if (!S.warned.has(k)) { S.warned.add(k); console.warn(`[links] flight status: call budget reached (${u.dayCalls}/${MAX_DAY} today, ${u.monthCalls}/${MAX_MONTH} this month); showing ERP dates only.`); }
    return false;
  }
  u.dayCalls++;
  u.monthCalls++;
  void saveUsage(u);
  return true;
}

/** Current counters, e.g. for diagnostics. */
export async function flightStatusUsage() {
  const u = await loadUsage();
  roll(u);
  return { provider: flightStatusProvider, ...u, maxDay: MAX_DAY, maxMonth: MAX_MONTH };
}

/* ───────── lookups ───────── */

const errLine = (e: unknown) => {
  const x = e as { name?: string; message?: string };
  return `${x?.name ?? 'Error'}: ${(x?.message ?? String(e)).replace(/api_key=[^&\s]+/gi, 'api_key=***').slice(0, 120)}`;
};

function runLimited<T>(fn: () => Promise<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const start = () => {
      S.running++;
      fn().then(resolve, reject).finally(() => {
        S.running--;
        S.queue.shift()?.();
      });
    };
    if (S.running < CONCURRENCY) start();
    else S.queue.push(start);
  });
}

function lookupOne(q: StatusQuery): Promise<StatusResult | null> {
  const key = statusKey(q);
  const running = S.inflight.get(key);
  if (running) return running;
  const p = runLimited(async () => {
    if (!provider || !(await takeBudget())) return null;
    try {
      const result = await provider.lookup(q, AbortSignal.timeout(FETCH_TIMEOUT));
      S.cache.set(key, { at: Date.now(), ttl: result ? OK_TTL : FAIL_TTL, result });
      return result;
    } catch (e) {
      console.error(`[links] flight status ${provider.name} ${q.flightNo} ${q.date}: ${errLine(e)}`);
      S.cache.set(key, { at: Date.now(), ttl: FAIL_TTL, result: null });
      return null;
    }
  }).finally(() => S.inflight.delete(key));
  S.inflight.set(key, p);
  return p;
}

/**
 * Cached results for the given flights, starting lookups for the ones not cached yet. Waits at most
 * `waitMs` for new lookups; anything slower lands in the cache for the next request. Never throws.
 * Callers pass only flights inside their lookup window (see inLookupWindow).
 */
export async function flightStatuses(queries: StatusQuery[], waitMs = 4000): Promise<Map<string, StatusResult>> {
  const out = new Map<string, StatusResult>();
  if (!provider || !queries.length) return out;
  const now = Date.now();
  const pending: Promise<unknown>[] = [];
  for (const q of queries) {
    const key = statusKey(q);
    const hit = S.cache.get(key);
    if (hit && now - hit.at < hit.ttl) {
      if (hit.result) out.set(key, hit.result);
      continue;
    }
    if (hit && !hit.result && now - hit.at >= hit.ttl) S.cache.delete(key);
    else if (hit?.result) out.set(key, hit.result); // stale but better than nothing while refreshing
    pending.push(lookupOne(q).then(r => { if (r) out.set(key, r); }).catch(() => undefined));
  }
  if (pending.length) {
    await Promise.race([Promise.allSettled(pending), new Promise(r => setTimeout(r, waitMs))]);
  }
  if (S.cache.size > 500) {
    for (const [k, e] of S.cache) if (now - e.at > e.ttl) S.cache.delete(k);
  }
  return out;
}
