/**
 * Sample flight board generator.
 * A fixed weekly template (ref.ROUTES) is expanded per calendar date, with per-date
 * delays, loads, cancellations and Links consol MAWBs seeded by the date. Statuses are
 * computed against "now" at query time, so the board looks live yet is stable within a day.
 */
import type { AirlineRef, Direction, Flight, FlightKind, FlightListResponse, FlightQuery, FlightRow, FlightStatus, GatewayCode, GatewayInfo, SourceCapabilities, Stats } from '../../types';
import { FLIGHT_STATUSES } from '../../types';
import { hashStr, Rng } from '../../rng';
import { addDays, hhmmToMin, isoWeekday, siteToday, toZonedIso, zonedWallToMs } from '../../time';
import { normFlightNo } from '../../refs';
import { AIRCRAFT_CAP, AIRLINES, AIRPORTS, blockMin, handlersOf, ONWARD, pubAirport, ROUTES } from './ref';
type AirlineRefFull = AirlineRef;
import { canonicalMawb, consolTotals, keyForCarrier, serviceMatches, SERVICES } from './consol';

/* ───────── compiled weekly template ───────── */

interface RouteDef {
  key: string;
  airline: AirlineRefFull;
  gateway: GatewayCode;
  origin: string;
  via?: string;
  kind: FlightKind;
  aircraft: string;
  days: Set<number>;
  arrMin: number;
  arrNo: string;
  arrDuration: number;
  depNo: string;
  depMin: number;
  depTo: string;
  depDuration: number;
  handler: string;
}

const ROUTE_DEFS: RouteDef[] = (() => {
  const used = new Map<string, Set<number>>();
  return ROUTES.map((row, i) => {
    const [al, gw, origin, via, kind, aircraft, days, hhmm] = row;
    const r = new Rng(`route|${al}|${gw}|${origin}|${i}`);
    const set = used.get(al) ?? new Set<number>();
    used.set(al, set);
    const hubCarrier = al === 'AI'; // home carrier of the sample gateways: inbound to its own hub uses even numbers
    let n = 0, d = 0;
    do {
      n = kind === 'freighter' ? r.int(4000, 9898) : r.int(100, 798);
      n = hubCarrier ? n - (n % 2) : n | 1;
      d = hubCarrier ? n - 1 : n + 1;
    } while (set.has(n) || set.has(d));
    set.add(n); set.add(d);
    const arrMin = hhmmToMin(hhmm);
    const turn = kind === 'freighter' ? r.int(150, 300) : r.int(85, 150);
    const onward = kind === 'freighter' && ONWARD[al] && r.chance(0.4) ? r.pick(ONWARD[al]) : null;
    const depTo = onward ?? (via || origin);
    const arrDuration = via ? blockMin(origin, via) + r.int(80, 140) + blockMin(via, gw) : blockMin(origin, gw);
    const handlers = handlersOf(gw);
    return {
      key: `${al}${n}-${gw}`,
      airline: AIRLINES[al],
      gateway: gw,
      origin,
      via: via || undefined,
      kind,
      aircraft,
      days: new Set(days === 'D' ? [1, 2, 3, 4, 5, 6, 7] : days.split('').map(Number)),
      arrMin,
      arrNo: `${al} ${n}`,
      arrDuration,
      depNo: `${al} ${d}`,
      depMin: arrMin + Math.round(turn / 5) * 5,
      depTo,
      depDuration: blockMin(gw, depTo),
      handler: handlers[hashStr(al + gw) % handlers.length],
    };
  });
})();

export const routesOf = (airline: string) => ROUTE_DEFS.filter(r => r.airline.code === airline);
export const allRoutes = () => ROUTE_DEFS;

/* ───────── per-date base records (status-free) ───────── */

export interface ConsolOnBoard { mawb: string; key: number; serviceId: string }

export interface BaseFlight {
  id: string;
  date: string;
  direction: Direction;
  gateway: GatewayCode;
  flightNo: string;
  airline: AirlineRefFull;
  otherEnd: string;
  via?: string;
  aircraft: string;
  kind: FlightKind;
  schedMs: number;
  delayMin: number;
  cancelled: boolean;
  divertTo?: GatewayCode;
  durationMin: number;
  handler: string;
  stand?: string;
  cargoKg: number;
  consol: ConsolOnBoard[];
}

const compact = (no: string) => no.replace(/\s+/g, '');
const flightId = (date: string, dir: Direction, gw: string, no: string) => `${date}-${dir}-${gw}-${compact(no)}`;

/** Every gateway of the sample schedule (derived from the route template, not a fixed list). */
export const GATEWAY_CODES: GatewayCode[] = [...new Set(ROUTES.map(r => r[1]))];

/** Sample freighter stand: gateway letter plus a number, e.g. "B12". */
const standFor = (gw: GatewayCode, r: Rng) => `${gw[0]}${r.int(1, 24)}`;

function delayOf(r: Rng): number {
  const x = r.next();
  return x < 0.6 ? r.int(-12, 10) : x < 0.86 ? r.int(15, 70) : x < 0.97 ? r.int(71, 200) : r.int(201, 420);
}

function makeBase(route: RouteDef, date: string, dir: Direction, minutes: number): BaseFlight {
  const flightNo = dir === 'arr' ? route.arrNo : route.depNo;
  const r = new Rng(`${date}|${dir}|${compact(flightNo)}`);
  const cancelled = r.chance(0.02);
  const delayMin = delayOf(r);
  const cap = AIRCRAFT_CAP[route.aircraft] ?? 10000;
  const lf = route.kind === 'freighter' ? r.range(0.55, 0.95) : r.range(0.35, 0.9);
  // Diversions stay inside the country of the gateway; a lone gateway in its country never diverts.
  const alternates = GATEWAY_CODES.filter(g => g !== route.gateway && AIRPORTS[g].country === AIRPORTS[route.gateway].country);
  const divert = dir === 'arr' && !cancelled && r.chance(0.006) && alternates.length > 0;
  const b: BaseFlight = {
    id: flightId(date, dir, route.gateway, flightNo),
    date,
    direction: dir,
    gateway: route.gateway,
    flightNo,
    airline: route.airline,
    otherEnd: dir === 'arr' ? route.origin : route.depTo,
    via: dir === 'arr' ? route.via : undefined,
    aircraft: route.aircraft,
    kind: route.kind,
    schedMs: zonedWallToMs(date, minutes),
    delayMin,
    cancelled,
    divertTo: divert ? r.pick(alternates) : undefined,
    durationMin: dir === 'arr' ? route.arrDuration : route.depDuration,
    handler: route.handler,
    stand: route.kind === 'freighter' ? standFor(route.gateway, r) : undefined,
    cargoKg: Math.round((cap * lf) / 10) * 10,
    consol: [],
  };
  if (dir === 'arr' && !cancelled && !divert) {
    const matching = SERVICES.filter(s => serviceMatches(s, { airline: route.airline.code, gateway: route.gateway, otherEnd: route.origin, via: route.via }));
    if (matching.length) {
      const n = r.pick([0, 0, 1, 1, 1, 2, 2, 3]);
      const seen = new Set<number>();
      for (let k = 0; k < n; k++) {
        const svc = r.pick(matching);
        const key = keyForCarrier(r.int(0, 99999), route.airline.code);
        if (seen.has(key)) continue;
        seen.add(key);
        b.consol.push({ mawb: canonicalMawb(key), key, serviceId: svc.id });
      }
    }
  }
  return b;
}

const dayCache = new Map<string, BaseFlight[]>();

/** Every flight (both directions, all gateways) for a calendar date, sorted by scheduled time. Memoised. */
export function dayBase(date: string): BaseFlight[] {
  const hit = dayCache.get(date);
  if (hit) return hit;
  const wd = isoWeekday(date), wdPrev = isoWeekday(addDays(date, -1));
  const out: BaseFlight[] = [];
  for (const route of ROUTE_DEFS) {
    if (route.days.has(wd)) out.push(makeBase(route, date, 'arr', route.arrMin));
    if (route.depMin < 1440 && route.days.has(wd)) out.push(makeBase(route, date, 'dep', route.depMin));
    if (route.depMin >= 1440 && route.days.has(wdPrev)) out.push(makeBase(route, date, 'dep', route.depMin - 1440));
  }
  out.sort((a, b) => a.schedMs - b.schedMs || a.flightNo.localeCompare(b.flightNo));
  if (dayCache.size >= 32) dayCache.delete(dayCache.keys().next().value!);
  dayCache.set(date, out);
  return out;
}

export function parseFlightId(id: string): { date: string; dir: Direction } | null {
  const m = /^(\d{4}-\d{2}-\d{2})-(arr|dep)-([A-Z]{3})-([A-Z0-9]+)$/.exec(id);
  return m ? { date: m[1], dir: m[2] as Direction } : null;
}

export function baseById(id: string): BaseFlight | null {
  const p = parseFlightId(id);
  if (!p) return null;
  return dayBase(p.date).find(b => b.id === id) ?? null;
}

/** What the generated sample feed provides (everything the UI can show). */
export const SAMPLE_CAPABILITIES: SourceCapabilities = {
  mode: 'sample', departures: true, liveStatus: true, flightKinds: true,
  directory: 'full', consol: 'services', listRefs: true, hawbFormat: 'links',
};

/* ───────── status against "now" ───────── */

const MIN = 60000;

export function toFlight(b: BaseFlight, now: number): Flight {
  const iso = (ms: number) => toZonedIso(ms);
  let status: FlightStatus, est: number | undefined, actual: number | undefined, remark: string | undefined;
  const lateOk = (revealed: boolean) => (revealed && b.delayMin >= 15 ? 'Delayed' : now >= b.schedMs - 480 * MIN ? 'On time' : 'Scheduled');
  if (b.direction === 'arr') {
    const dep0 = b.schedMs - b.durationMin * MIN + b.delayMin * MIN;
    const arr = b.schedMs + b.delayMin * MIN;
    if (b.cancelled) { status = 'Cancelled'; remark = 'Cancelled by the operator'; }
    else if (now < dep0) {
      const revealed = now >= b.schedMs - b.durationMin * MIN - 180 * MIN;
      status = lateOk(revealed);
      est = revealed ? arr : undefined;
    } else if (now < arr) { status = now < dep0 + 20 * MIN ? 'Departed' : 'Airborne'; est = arr; }
    else if (b.divertTo) { status = 'Diverted'; est = arr; remark = `Diverted to ${b.divertTo}`; }
    else { status = now < arr + (b.kind === 'freighter' ? 75 : 120) * MIN ? 'Landed' : 'Arrived'; est = arr; actual = arr; }
  } else {
    const dep = b.schedMs + b.delayMin * MIN;
    if (b.cancelled) { status = 'Cancelled'; remark = 'Cancelled by the operator'; }
    else if (now < dep) {
      const revealed = now >= b.schedMs - 360 * MIN;
      status = lateOk(revealed);
      est = revealed ? dep : undefined;
    } else { status = now < dep + 15 * MIN ? 'Departed' : now < dep + b.durationMin * MIN ? 'Airborne' : 'Landed'; est = dep; actual = dep; }
  }
  return {
    id: b.id,
    direction: b.direction,
    gateway: b.gateway,
    flightNo: b.flightNo,
    airline: { code: b.airline.code, name: b.airline.name, prefix: b.airline.prefix },
    otherEnd: pubAirport(b.otherEnd),
    via: b.via ? pubAirport(b.via) : undefined,
    aircraft: b.aircraft,
    kind: b.kind,
    sched: iso(b.schedMs),
    est: est != null ? iso(est) : undefined,
    actual: actual != null ? iso(actual) : undefined,
    status,
    handler: b.handler,
    stand: b.stand,
    consolMawbs: b.consol.map(c => c.mawb),
    consolCount: b.consol.length,
    cargoKg: b.cargoKg,
    durationMin: b.durationMin,
    remark,
    timeKnown: true,
  };
}

export function toRow(f: Flight): FlightRow {
  return {
    id: f.id, direction: f.direction, gateway: f.gateway, flightNo: f.flightNo,
    airline: { code: f.airline.code, name: f.airline.name },
    otherEnd: f.otherEnd, via: f.via, aircraft: f.aircraft, kind: f.kind,
    sched: f.sched, est: f.est, actual: f.actual,
    otherEndSched: toZonedIso(Date.parse(f.sched) + (f.direction === 'arr' ? -f.durationMin : f.durationMin) * MIN),
    status: f.status, handler: f.handler,
    consolCount: f.consolCount, cargoKg: f.cargoKg, remark: f.remark, timeKnown: true,
  };
}

/* ───────── queries ───────── */

const DONE: FlightStatus[] = ['Landed', 'Arrived', 'Cancelled', 'Diverted'];
const timeOf = (f: Flight) => Date.parse(f.est ?? f.sched);

function textMatch(f: Flight, q: string): boolean {
  const hay = [f.flightNo, compact(f.flightNo), f.airline.name, f.airline.code, f.otherEnd.city, f.otherEnd.iata, f.otherEnd.country, f.via?.city, f.via?.iata, f.gateway, f.handler]
    .filter(Boolean).join(' ').toLowerCase();
  return q.split(/\s+/).every(t => hay.includes(t) || compact(f.flightNo).toLowerCase() === normFlightNo(t).toLowerCase());
}

export function queryFlights(q: FlightQuery, now: number): FlightListResponse {
  const today = siteToday(now);
  const date = q.date ?? today;
  const pageSize = q.pageSize ?? 20;
  const all = dayBase(date).filter(b => b.direction === q.dir).map(b => toFlight(b, now));
  const text = q.q?.trim().toLowerCase();
  const statusSet = q.status?.length ? new Set(q.status) : null;
  const pass = (f: Flight, skip: 'airline' | 'status' | null) =>
    (!q.gateway || f.gateway === q.gateway) &&
    (!q.kind || f.kind === q.kind) &&
    (!q.consol || f.consolMawbs.length > 0) &&
    (!q.upcoming || !DONE.includes(f.status)) &&
    (!text || textMatch(f, text)) &&
    (skip === 'airline' || !q.airline || f.airline.code === q.airline) &&
    (skip === 'status' || !statusSet || statusSet.has(f.status));

  const airlineMap = new Map<string, { code: string; name: string; count: number }>();
  const statusMap = new Map<FlightStatus, number>();
  for (const f of all) {
    if (pass(f, 'airline')) {
      const a = airlineMap.get(f.airline.code) ?? { code: f.airline.code, name: f.airline.name, count: 0 };
      a.count++; airlineMap.set(f.airline.code, a);
    }
    if (pass(f, 'status')) statusMap.set(f.status, (statusMap.get(f.status) ?? 0) + 1);
  }
  let rows = all.filter(f => pass(f, null));
  if (q.upcoming) rows.sort((a, b) => timeOf(a) - timeOf(b));
  const total = rows.length;
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const page = Math.min(Math.max(1, q.page ?? 1), pages);
  let nowPage: number | null = null;
  if (date === today && !q.upcoming && total) {
    // Rows are in scheduled order here, so find "now" by scheduled time; one early flight running late must not pin the board to page 1.
    const idx = rows.findIndex(f => Date.parse(f.sched) >= now - 30 * MIN);
    nowPage = idx === -1 ? pages : Math.floor(idx / pageSize) + 1;
  }
  rows = rows.slice((page - 1) * pageSize, page * pageSize);
  return {
    rows: rows.map(toRow),
    total,
    page,
    pageSize,
    date,
    dir: q.dir,
    updatedAt: toZonedIso(now),
    nowPage,
    capabilities: SAMPLE_CAPABILITIES,
    facets: {
      airlines: [...airlineMap.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)),
      statuses: FLIGHT_STATUSES.filter(s => statusMap.has(s)).map(s => ({ status: s, count: statusMap.get(s)! })),
    },
  };
}

/** Gateways of the sample schedule with today's inbound count, busiest first. */
export function gatewayList(now: number): GatewayInfo[] {
  const counts = new Map<string, number>(GATEWAY_CODES.map(g => [g, 0]));
  for (const b of dayBase(siteToday(now))) if (b.direction === 'arr' && !b.cancelled) counts.set(b.gateway, (counts.get(b.gateway) ?? 0) + 1);
  return [...counts]
    .map(([code, inboundToday]) => ({ code, city: AIRPORTS[code].city, country: AIRPORTS[code].country, inboundToday }))
    .sort((a, b) => b.inboundToday - a.inboundToday || a.code.localeCompare(b.code));
}

/** Flights with a given number on a date (or the nearest operating day within ±3 days). */
export function flightsByNumber(compactNo: string, date: string | undefined, now: number): { date: string; flights: Flight[] } {
  const today = siteToday(now);
  const order = date ? [date] : [0, 1, -1, 2, -2, 3, -3].map(k => addDays(today, k));
  for (const d of order) {
    const hits = dayBase(d).filter(b => compact(b.flightNo) === compactNo);
    if (hits.length) return { date: d, flights: hits.map(b => toFlight(b, now)) };
  }
  return { date: date ?? today, flights: [] };
}

/* ───────── stats ───────── */

export function computeStats(now: number): Stats {
  const today = siteToday(now);
  const monday = addDays(today, 1 - isoWeekday(today));
  let tonnesKg = 0, consolFlightsWeek = 0, consolMawbsWeek = 0, consolKg = 0;
  for (let k = 0; k < 7; k++) {
    for (const b of dayBase(addDays(monday, k))) {
      if (b.direction !== 'arr' || b.cancelled) continue;
      tonnesKg += b.cargoKg;
      if (b.consol.length) {
        consolFlightsWeek++;
        consolMawbsWeek += b.consol.length;
        for (const c of b.consol) consolKg += consolTotals(c.key).chargeableKg;
      }
    }
  }
  const todays = dayBase(today).filter(b => b.direction === 'arr' && !b.cancelled).map(b => ({ b, f: toFlight(b, now) }));
  const byGateway = GATEWAY_CODES.map(g => {
    const list = todays.filter(x => x.b.gateway === g);
    return { gateway: g, inboundToday: list.length, freightersToday: list.filter(x => x.b.kind === 'freighter').length, consolToday: list.filter(x => x.b.consol.length).length };
  });
  let landed24 = 0, onTime24 = 0;
  for (const d of [addDays(today, -1), today]) {
    for (const b of dayBase(d)) {
      if (b.direction !== 'arr' || b.cancelled || b.divertTo) continue;
      const arr = b.schedMs + b.delayMin * MIN;
      if (arr <= now && arr > now - 24 * 60 * MIN) { landed24++; if (b.delayMin <= 15) onTime24++; }
    }
  }
  return {
    date: today,
    updatedAt: toZonedIso(now),
    weekStart: monday,
    weekEnd: addDays(monday, 6),
    inboundToday: todays.length,
    freightersToday: todays.filter(x => x.b.kind === 'freighter').length,
    bellyToday: todays.filter(x => x.b.kind === 'belly').length,
    landedToday: todays.filter(x => x.f.status === 'Landed' || x.f.status === 'Arrived').length,
    consolFlightsWeek,
    consolMawbsWeek,
    tonnesWeek: Math.round(tonnesKg / 1000),
    consolTonnesWeek: Math.round(consolKg / 100) / 10,
    onTimePct: landed24 ? Math.round((onTime24 / landed24) * 100) : null,
    byGateway,
    capabilities: SAMPLE_CAPABILITIES,
  };
}

