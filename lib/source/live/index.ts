/**
 * Live DataSource: Links air-import jobs from the MP Cargo ERP (read-only snapshot, see snapshot.ts),
 * optionally overlaid with a flight-status API (lib/flightstatus) for real times and statuses.
 *
 * Privacy: DTOs carry flight number/date, ETA/ATA, origin, gateway, airline, pieces, gross weight, the
 * queried MAWB/HAWB, counts and milestone dates. Never party names, goods, values, Bill of Entry numbers,
 * remarks or staff columns, and never OTHER waybill / house bill numbers (consols: counts only).
 */
import 'server-only';
import type { DataSource, TrackResult } from '../types';
import type {
  Airport, ConsolLane, Flight, FlightListResponse, FlightQuery, FlightRow, FlightStatus, GatewayInfo, Leg, LinksLoad, Milestone,
  MilestoneCode, Operator, OperatorCategory, OperatorQuery, Shipment, ShipmentStatus, SourceCapabilities, Stats,
} from '../../types';
import { FLIGHT_STATUSES, OPERATOR_CATEGORIES } from '../../types';
import { addDays, isoWeekday, toZonedIso, WEEKDAY_SHORT, zonedWallToMs } from '../../time';
import { airportCity, airportInfo } from '../../gateways';
import { normFlightNo, parseFlightNo, parseMawb } from '../../refs';
import { flightStatuses, flightStatusProvider, inLookupWindow, statusKey, type StatusResult } from '../../flightstatus';
import { OPERATORS as SAMPLE_OPERATORS } from '../sample/operators';
import { getSnapshot, today, type FlightGroup, type Job, type Snapshot } from './snapshot';
import { fmtMawb, normHawb, type OriginRef } from './mapping';

const MIN = 60_000;
const PAGE = 20;
const DONE: FlightStatus[] = ['Landed', 'Arrived', 'Cancelled', 'Diverted'];

const capabilities = (): SourceCapabilities => ({
  mode: 'live',
  departures: false,
  liveStatus: !!flightStatusProvider,
  liveStatusBy: flightStatusProvider ?? undefined,
  flightKinds: false,
  directory: 'airlines',
  consol: 'lanes',
  listRefs: false,
  hawbFormat: 'free',
});

/* ───────── small helpers ───────── */

const midnight = (date: string) => toZonedIso(zonedWallToMs(date, 0));
const iso = (ms: number) => toZonedIso(ms);
const pub = (o: OriginRef): Airport => ({ iata: o.iata, city: o.city, country: o.country });
const gwAirport = (code: string): Airport => ({ iata: code, city: airportCity(code), country: airportInfo(code)?.country ?? '' });
const anyAirport = (code: string): Airport => ({ iata: code, city: airportCity(code), country: airportInfo(code)?.country ?? '' });
const minOf = (xs: (string | null)[]) => xs.reduce<string | null>((a, b) => (b && (!a || b < a) ? b : a), null);
const maxOf = (xs: (string | null)[]) => xs.reduce<string | null>((a, b) => (b && (!a || b > a) ? b : a), null);
const allOf = (jobs: Job[], k: 'boe' | 'finalDest' | 'delivered') => (jobs.length && jobs.every(j => j[k]) ? maxOf(jobs.map(j => j[k])) : null);
const daysBetween = (a: string, b: string) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86400000);
const slugify = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const mostCommon = <T,>(xs: T[], key: (x: T) => string): T | undefined => {
  const n = new Map<string, { x: T; c: number }>();
  for (const x of xs) { const k = key(x); const e = n.get(k); if (e) e.c++; else n.set(k, { x, c: 1 }); }
  return [...n.values()].sort((a, b) => b.c - a.c)[0]?.x;
};

/* ───────── flight status overlay ───────── */

const queryOf = (g: FlightGroup) => ({ flightNo: g.fn.compact, date: g.date, depDate: g.flightDate !== g.date ? g.flightDate : undefined, arrIata: g.gateway });

/** Status results for the groups inside their lookup window (cached / budgeted in lib/flightstatus). */
async function statusesFor(groups: FlightGroup[], now: number): Promise<Map<string, StatusResult>> {
  const out = new Map<string, StatusResult>();
  if (!flightStatusProvider || !groups.length) return out;
  const eligible = groups.filter(g => inLookupWindow(g.flightDate, g.date, now));
  if (!eligible.length) return out;
  const seen = new Set<string>();
  const queries = eligible.map(queryOf).filter(q => { const k = statusKey(q); if (seen.has(k)) return false; seen.add(k); return true; });
  const res = await flightStatuses(queries);
  for (const g of eligible) { const r = res.get(statusKey(queryOf(g))); if (r) out.set(g.id, r); }
  return out;
}

/* ───────── flights ───────── */

function linksLoad(g: FlightGroup): LinksLoad {
  return { shipments: g.jobs.length, mawbs: g.mawbs, consols: g.consols, pieces: g.pieces, weightKg: g.kg };
}

function erpStatus(g: FlightGroup, t: string): { status: FlightStatus; remark?: string } {
  if (g.ata) return { status: 'Arrived' };
  if (g.date < t) return { status: 'Landed', remark: 'Landed per schedule' };
  return { status: 'Scheduled' };
}

function toFlight(g: FlightGroup, now: number, st?: StatusResult): Flight {
  const t = today(now);
  const erp = erpStatus(g, t);
  const f: Flight = {
    id: g.id,
    direction: 'arr',
    gateway: g.gateway,
    flightNo: g.fn.display,
    airline: g.airline,
    otherEnd: pub(g.origin),
    aircraft: '',
    kind: 'unknown',
    sched: midnight(g.date),
    actual: g.ata ? midnight(g.ata) : undefined,
    status: erp.status,
    handler: '',
    consolMawbs: [],
    consolCount: g.consols,
    cargoKg: g.kg,
    durationMin: 0,
    remark: erp.remark,
    timeKnown: false,
    links: linksLoad(g),
  };
  if (!st) return f;

  f.statusBy = st.provider;
  f.remark = undefined;
  if (st.aircraft) f.aircraft = st.aircraft;
  if (st.kind) f.kind = st.kind;
  if (st.dep.iata && st.dep.iata !== g.origin.iata) {
    f.otherEnd = anyAirport(st.dep.iata);
    f.cargoOrigin = pub(g.origin);
  }
  const sched = st.arr.sched;
  if (sched) {
    f.timeKnown = true;
    f.sched = iso(sched);
    const est = st.arr.actual ?? st.arr.est;
    f.est = est && Math.abs(est - sched) >= MIN ? iso(est) : undefined;
    f.actual = st.arr.actual ? iso(st.arr.actual) : undefined;
    if (st.dep.sched && st.dep.sched < sched) f.durationMin = Math.round((sched - st.dep.sched) / MIN);
  }
  let status: FlightStatus = st.status ?? erp.status;
  if (status === 'Scheduled' && sched) {
    const exp = st.arr.est ?? sched;
    if (exp - sched >= 15 * MIN) status = 'Delayed';
    else if (now >= sched - 8 * 60 * MIN) status = 'On time';
  }
  if (status === 'Landed') {
    const landed = st.arr.actual ?? st.arr.est ?? sched;
    if (g.ata || (landed && now > landed + 120 * MIN)) status = 'Arrived';
  }
  if (g.ata && !DONE.includes(status)) status = 'Arrived';
  f.status = status;
  if (status === 'Diverted') f.remark = 'Diverted';
  return f;
}

function toRow(f: Flight, st?: StatusResult): FlightRow {
  return {
    id: f.id, direction: f.direction, gateway: f.gateway, flightNo: f.flightNo,
    airline: { code: f.airline.code, name: f.airline.name },
    otherEnd: f.otherEnd, via: f.via, aircraft: f.aircraft, kind: f.kind,
    sched: f.sched, est: f.est, actual: f.actual,
    otherEndSched: f.timeKnown && st?.dep.sched ? iso(st.dep.sched) : undefined,
    status: f.status, handler: f.handler,
    consolCount: f.consolCount, cargoKg: f.cargoKg, remark: f.remark,
    timeKnown: f.timeKnown, statusBy: f.statusBy, cargoOrigin: f.cargoOrigin,
  };
}

const compact = (no: string) => no.replace(/\s+/g, '');

function textMatch(f: Flight, q: string): boolean {
  const hay = [f.flightNo, compact(f.flightNo), f.airline.name, f.airline.code, f.otherEnd.city, f.otherEnd.iata, f.otherEnd.country, f.cargoOrigin?.city, f.cargoOrigin?.iata, f.gateway, airportCity(f.gateway)]
    .filter(Boolean).join(' ').toLowerCase();
  return q.split(/\s+/).every(t => hay.includes(t) || compact(f.flightNo).toLowerCase() === normFlightNo(t).toLowerCase());
}

async function flightsFor(groups: FlightGroup[], now: number) {
  const st = await statusesFor(groups, now);
  return groups.map(g => ({ g, st: st.get(g.id), f: toFlight(g, now, st.get(g.id)) }));
}

function emptyList(q: FlightQuery, date: string, snap: Snapshot | null, pageSize: number): FlightListResponse {
  return {
    rows: [], total: 0, page: 1, pageSize, date, dir: q.dir, updatedAt: toZonedIso(snap?.loadedAt ?? Date.now()), nowPage: null,
    capabilities: capabilities(), facets: { airlines: [], statuses: [] },
  };
}

async function listFlights(q: FlightQuery): Promise<FlightListResponse> {
  const now = Date.now();
  const t = today(now);
  const pageSize = q.pageSize ?? PAGE;
  const date = q.date ?? t;
  if (q.dir === 'dep') return emptyList(q, date, null, pageSize);
  const snap = await getSnapshot();

  // Cheap group-level filters, used to decide when the default / upcoming views fall back to other days.
  const pre = (g: FlightGroup) =>
    (!q.gateway || g.gateway === q.gateway) && (!q.airline || g.airline.code === q.airline) && (!q.consol || g.consols > 0);
  let groups: FlightGroup[];
  let window: { from: string; to: string } | undefined;
  let recent = false;
  if (q.upcoming && !q.date) {
    groups = snap.flights.filter(g => g.date >= t && !g.ata && pre(g)).slice(0, 60);
    if (!groups.length) {
      // Nothing due: show the latest arrivals instead (newest first), flagged by `window`.
      groups = snap.flights.filter(g => g.date < t && pre(g)).slice(-Math.max(pageSize, 6));
      recent = groups.length > 0;
      if (recent) window = { from: groups[0].date, to: groups[groups.length - 1].date };
    }
  } else if (q.date) {
    groups = snap.flightsByDate.get(q.date) ?? [];
  } else {
    groups = snap.flightsByDate.get(t) ?? [];
    if (!groups.some(pre)) {
      // Nothing today (for these filters): show recent and upcoming days (date-grouped), so the board is never just empty.
      const from = addDays(t, -14), to = addDays(t, 30);
      groups = snap.flights.filter(g => g.date >= from && g.date <= to);
      if (!groups.some(pre)) groups = snap.flights.filter(g => g.date < t && pre(g)).slice(-10);
      if (groups.length) window = { from: groups[0].date, to: groups[groups.length - 1].date };
    }
  }

  const all = (await flightsFor(groups, now));
  const text = q.q?.trim().toLowerCase();
  const statusSet = q.status?.length ? new Set(q.status) : null;
  const pass = (f: Flight, skip: 'airline' | 'status' | null) =>
    (!q.gateway || f.gateway === q.gateway) &&
    (!q.kind || f.kind === q.kind) &&
    (!q.consol || f.consolCount > 0) &&
    (!q.upcoming || recent || !DONE.includes(f.status)) &&
    (!text || textMatch(f, text)) &&
    (skip === 'airline' || !q.airline || f.airline.code === q.airline) &&
    (skip === 'status' || !statusSet || statusSet.has(f.status));

  const airlineMap = new Map<string, { code: string; name: string; count: number }>();
  const statusMap = new Map<FlightStatus, number>();
  for (const { f } of all) {
    if (pass(f, 'airline')) {
      const a = airlineMap.get(f.airline.code) ?? { code: f.airline.code, name: f.airline.name, count: 0 };
      a.count++; airlineMap.set(f.airline.code, a);
    }
    if (pass(f, 'status')) statusMap.set(f.status, (statusMap.get(f.status) ?? 0) + 1);
  }
  const timeOf = (f: Flight) => Date.parse(f.est ?? f.sched);
  const rows = all.filter(x => pass(x.f, null)).sort((a, b) => (recent ? -1 : 1) * (timeOf(a.f) - timeOf(b.f)) || a.f.flightNo.localeCompare(b.f.flightNo));
  const total = rows.length;
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const page = Math.min(Math.max(1, q.page ?? 1), pages);
  return {
    rows: rows.slice((page - 1) * pageSize, page * pageSize).map(x => toRow(x.f, x.st)),
    total,
    page,
    pageSize,
    date,
    dir: 'arr',
    updatedAt: toZonedIso(snap.loadedAt),
    nowPage: null,
    capabilities: capabilities(),
    window,
    facets: {
      airlines: [...airlineMap.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)),
      statuses: FLIGHT_STATUSES.filter(s => statusMap.has(s)).map(s => ({ status: s, count: statusMap.get(s)! })),
    },
  };
}

/* ───────── tracking ───────── */

interface Ms { code: MilestoneCode; label: string; location: string; date?: string | null; est?: string | null; done: boolean; leg?: number; atMs?: number; estMs?: number }

function buildShipment(snap: Snapshot, primary: Job[], totals: Job[], mawb: string, now: number, st: StatusResult | undefined, group: FlightGroup | undefined): Shipment {
  const t = today(now);
  const recentCutoff = addDays(t, -30);
  const info = mawb ? snap.byMawb.get(mawb) : undefined;
  const first = primary[0];
  const origin = mostCommon(primary.map(j => j.origin), o => o.iata) ?? first.origin;
  const gateway = mostCommon(primary.map(j => j.gateway).filter(Boolean), x => x) ?? first.gateway;
  const dest = gwAirport(gateway);
  const flightJob = primary.find(j => j.flight && j.flightDate) ?? first;
  const fn = group?.fn ?? flightJob.flight;
  const flightDate = group?.flightDate ?? flightJob.flightDate;
  const arrDate = group?.date ?? maxOf(primary.map(j => j.arrDate));
  const ata = maxOf(primary.map(j => j.ata));
  const consol = info ? info.consol : !!first.hawb;
  const recent = !arrDate || arrDate >= recentCutoff;

  // Departure / arrival, from the flight-status API when matched, else ERP dates.
  const depAirport = st?.dep.iata && st.dep.iata !== origin.iata ? anyAirport(st.dep.iata) : pub(origin);
  const depActual = st?.dep.actual;
  const arrActual = st?.arr.actual;
  const apiStatus = st?.status;
  const depDone = !!depActual || (!!apiStatus && ['Departed', 'Airborne', 'Landed', 'Arrived', 'Diverted'].includes(apiStatus)) || !!ata || (!!flightDate && flightDate < t) || (!!arrDate && arrDate < t);
  const arrDone = !!ata || !!arrActual || apiStatus === 'Landed' || (!!arrDate && arrDate < t);
  const docs = minOf(primary.map(j => j.docs));
  const opened = minOf(primary.map(j => j.opened));
  const boe = allOf(primary, 'boe'), fda = allOf(primary, 'finalDest'), delivered = allOf(primary, 'delivered');

  const ms: Ms[] = [];
  if (opened) ms.push({ code: 'BKD', label: 'Import job opened by Links', location: gateway, date: opened, done: true });
  if (docs || recent) ms.push({ code: 'AWD', label: 'Shipping documents received', location: gateway, date: docs, done: !!docs });
  if (flightDate || st?.dep.sched) {
    const label = fn ? `Flight ${fn.display} ${depDone ? 'departed' : 'departs'} ${depAirport.iata || depAirport.city}` : `Departed ${depAirport.iata || depAirport.city}`;
    ms.push({ code: 'DEP', label, location: depAirport.iata, leg: 1, done: depDone, date: depDone ? flightDate : null, est: depDone ? null : flightDate, atMs: depDone ? depActual : undefined, estMs: depDone ? undefined : st?.dep.est ?? st?.dep.sched });
  }
  if (arrDate || ata || st?.arr.sched) {
    const perSchedule = arrDone && !ata && !arrActual && apiStatus !== 'Landed';
    ms.push({
      code: 'ARR', label: `Arrived at ${gateway}${perSchedule ? ' (per schedule)' : ''}`, location: gateway, leg: 1, done: arrDone,
      date: arrDone ? ata ?? arrDate : null, est: arrDone ? null : arrDate,
      atMs: arrDone ? arrActual : undefined, estMs: arrDone ? undefined : st?.arr.est ?? st?.arr.sched,
    });
  }
  if (boe || recent) ms.push({ code: 'BOE', label: 'Customs declaration filed', location: gateway, date: boe, done: !!boe });
  if (fda) ms.push({ code: 'FDA', label: 'At final destination', location: gateway, date: fda, done: true });
  if (delivered || recent) ms.push({ code: 'DLV', label: 'Delivered', location: gateway, date: delivered, done: !!delivered });

  const done = ms.filter(m => m.done).sort((a, b) => (a.date ?? '').localeCompare(b.date ?? ''));
  const pending = ms.filter(m => !m.done);
  const milestones: Milestone[] = [...done, ...pending].map(m => {
    const timed = m.done ? m.atMs : m.estMs;
    return {
      code: m.code, label: m.label, location: m.location, leg: m.leg, done: m.done,
      at: m.done ? (timed ? iso(timed) : m.date ? midnight(m.date) : undefined) : undefined,
      est: !m.done ? (timed ? iso(timed) : m.est ? midnight(m.est) : undefined) : undefined,
      timeKnown: !!timed,
    };
  });

  let status: ShipmentStatus = 'Booked';
  if (delivered) status = 'Delivered';
  else if (boe && recent) status = 'In customs';
  else if (arrDone) status = 'Arrived';
  else if (depDone) status = 'In transit';

  // Leg (the one flight the ERP records).
  const legs: Leg[] = [];
  if (fn && (flightDate || arrDate)) {
    const timed = !!st?.arr.sched;
    const legStatus: Leg['status'] = apiStatus === 'Cancelled' ? 'Cancelled' : arrDone ? 'Arrived' : depDone ? 'Departed' : 'Planned';
    legs.push({
      seq: 1,
      timeKnown: timed,
      statusBy: st?.provider,
      flightNo: fn.display,
      airline: group?.airline ?? first.awbAirline,
      from: depAirport,
      to: dest,
      schedDep: timed && st?.dep.sched ? iso(st.dep.sched) : midnight(flightDate ?? arrDate!),
      schedArr: timed ? iso(st!.arr.sched!) : midnight(arrDate ?? flightDate!),
      estDep: timed && st?.dep.est ? iso(st.dep.est) : undefined,
      estArr: timed && st?.arr.est ? iso(st.arr.est) : undefined,
      actualDep: timed && depActual ? iso(depActual) : undefined,
      actualArr: timed && arrActual ? iso(arrActual) : undefined,
      status: legStatus,
      flightId: group?.id,
      kind: st?.kind,
      aircraft: st?.aircraft,
    });
  }

  const etaTimed = arrActual ?? st?.arr.est ?? st?.arr.sched;
  const etaDate = ata ?? arrDate ?? flightDate ?? opened ?? t;
  const houses = info?.houses ?? (first.hawb ? 1 : 0);
  return {
    mawb: mawb ? fmtMawb(mawb) : '',
    hawbs: [],
    houses,
    mode: consol ? 'consol' : 'direct',
    airline: mawb ? first.awbAirline : group?.airline ?? first.awbAirline,
    origin: pub(origin),
    destination: dest,
    pieces: totals.reduce((n, j) => n + j.pieces, 0),
    weightKg: Math.round(totals.reduce((n, j) => n + j.kg, 0) * 10) / 10,
    legs,
    milestones,
    status,
    eta: etaTimed ? iso(etaTimed) : midnight(etaDate),
    deliveredAt: delivered ? midnight(delivered) : undefined,
    timeKnown: !!etaTimed,
    updatedAt: toZonedIso(snap.loadedAt),
  };
}

const latest = (jobs: Job[]) => [...jobs].sort((a, b) => (b.arrDate ?? b.opened ?? '').localeCompare(a.arrDate ?? a.opened ?? ''))[0];

function groupOf(snap: Snapshot, jobs: Job[]): FlightGroup | undefined {
  for (const j of jobs) {
    if (!j.flight || !j.flightDate || !j.gateway) continue;
    const g = snap.flightById.get(`${j.flightDate}-arr-${j.gateway}-${j.flight.compact}-${j.origin.iata || 'XXX'}`);
    if (g) return g;
  }
  return undefined;
}

async function track(ref: string): Promise<TrackResult> {
  const raw = (ref ?? '').trim();
  const digits = raw.replace(/[\s\-./]/g, '');
  const snap = await getSnapshot();
  const now = Date.now();

  const hawbResult = async (key: string): Promise<TrackResult | null> => {
    const hits = snap.byHawb.get(key);
    if (!hits?.length) return null;
    // House numbers are free-form and get reused: when one matches jobs on different MAWBs, refuse to guess
    // (showing the wrong shipment is worse than asking for the air waybill).
    const masters = new Set(hits.map(h => h.mawb || `job:${h.id}`));
    if (masters.size > 1) {
      return { ok: false, status: 400, code: 'invalid_format', error: `House bill ${key} matches more than one shipment. Track it by the 11-digit air waybill number instead.` };
    }
    const job = latest(hits);
    const totals = job.mawb ? snap.byMawb.get(job.mawb)?.jobs ?? [job] : [job];
    const group = groupOf(snap, [job]);
    const st = group ? (await statusesFor([group], now)).get(group.id) : undefined;
    // The consol's MAWB is another visitor's tracking key: a house bill result never reveals it (totals only).
    const shipment = { ...buildShipment(snap, [job], totals, job.mawb, now, st, group), mawb: '' };
    return { ok: true, shipment, house: { hawb: key, pieces: job.pieces, weightKg: job.kg }, query: { kind: 'hawb', ref: key } };
  };

  if (/^\d{11}$/.test(digits)) {
    const m = parseMawb(digits);
    const info = snap.byMawb.get(digits);
    if (m.ok && info) {
      const group = groupOf(snap, info.jobs);
      const st = group ? (await statusesFor([group], now)).get(group.id) : undefined;
      return { ok: true, shipment: buildShipment(snap, info.jobs, info.jobs, digits, now, st, group), query: { kind: 'mawb', ref: m.mawb } };
    }
    const asHouse = await hawbResult(digits);
    if (asHouse) return asHouse;
    if (!m.ok) return { ok: false, status: 400, code: m.code, error: m.error };
    return { ok: false, status: 404, code: 'not_found', error: `No Links air import was found for air waybill ${m.mawb}.` };
  }
  const key = normHawb(raw);
  // At least 6 characters: very short house numbers are too easy to guess or collide.
  if (!/^[A-Z0-9]{6,30}$/.test(key)) {
    return { ok: false, status: 400, code: 'invalid_format', error: 'Enter an 11-digit air waybill number (e.g. 176-12345675) or the house bill number from your documents.' };
  }
  return (await hawbResult(key)) ?? { ok: false, status: 404, code: 'not_found', error: `No Links air import was found for house bill ${key}.` };
}

/* ───────── consol lanes ───────── */

const LANE_DAYS = 90;

function lanes(snap: Snapshot, now: number): ConsolLane[] {
  const t = today(now);
  const from = addDays(t, -LANE_DAYS);
  const map = new Map<string, { origin: OriginRef; gateway: string; jobs: Job[]; future: string[] }>();
  for (const j of snap.jobs) {
    const d = j.flightDate ?? j.arrDate;
    if (!d || !j.gateway || d < from) continue;
    const key = `${j.origin.iata || 'XXX'}|${j.gateway}`;
    const e = map.get(key) ?? { origin: j.origin, gateway: j.gateway, jobs: [], future: [] };
    if (d > t) e.future.push(d); else e.jobs.push(j);
    map.set(key, e);
  }
  const out: ConsolLane[] = [];
  for (const e of map.values()) {
    const mawbs = new Set(e.jobs.map(j => j.mawb).filter(Boolean));
    const consols = [...mawbs].filter(m => snap.byMawb.get(m)?.consol).length;
    const air = new Map<string, ConsolLane['airlines'][number]>();
    for (const j of e.jobs) {
      if (!j.awbAirline.code) continue;
      const a = air.get(j.awbAirline.code) ?? { ...j.awbAirline, shipments: 0 };
      a.shipments++;
      air.set(j.awbAirline.code, a);
    }
    const flights = new Set(e.jobs.filter(j => j.flight && j.flightDate).map(j => `${j.flight!.compact}|${j.flightDate}`));
    const weekdays = [...new Set(e.jobs.map(j => j.flightDate).filter((d): d is string => !!d).map(isoWeekday))].sort();
    out.push({
      id: slugify(`${e.origin.iata || 'unknown'}-${e.gateway}`),
      origin: pub(e.origin),
      gateway: e.gateway,
      gatewayCity: airportCity(e.gateway),
      airlines: [...air.values()].sort((a, b) => b.shipments - a.shipments || a.name.localeCompare(b.name)),
      jobs: e.jobs.length,
      mawbs: mawbs.size,
      consols,
      weightKg: Math.round(e.jobs.reduce((n, j) => n + j.kg, 0)),
      flights: flights.size,
      weekdays,
      weekdayLabel: weekdays.map(d => WEEKDAY_SHORT[d - 1]).join(' · '),
      lastFlight: maxOf(e.jobs.map(j => j.flightDate ?? j.arrDate)),
      nextFlight: minOf(e.future),
    });
  }
  return out.sort((a, b) => b.jobs - a.jobs || (b.lastFlight ?? '').localeCompare(a.lastFlight ?? '') || a.origin.city.localeCompare(b.origin.city));
}

/* ───────── operators ───────── */

let opCache: { at: number; list: Operator[] } | null = null;

function operators(snap: Snapshot, now: number): Operator[] {
  if (opCache?.at === snap.loadedAt) return opCache.list;
  const from = addDays(today(now), -365);
  const per = new Map<string, { jobs: number; gateways: Set<string> }>();
  for (const j of snap.jobs) {
    const d = j.flightDate ?? j.arrDate ?? j.opened;
    if (!d || d < from || !j.awbAirline.code) continue;
    const e = per.get(j.awbAirline.code) ?? { jobs: 0, gateways: new Set<string>() };
    e.jobs++;
    if (j.gateway) e.gateways.add(j.gateway);
    per.set(j.awbAirline.code, e);
  }
  const live = gatewayVolumes(snap, now).map(g => g.code);
  const out: Operator[] = [];
  for (const [code, e] of per) {
    const a = snap.jobs.find(j => j.awbAirline.code === code)!.awbAirline;
    const gateways = live.filter(g => e.gateways.has(g));
    out.push({
      slug: slugify(`${a.name}-${a.code}`),
      name: a.name,
      category: 'Airline',
      gateways,
      location: `Carried Links air imports into ${gateways.join(', ') || 'Links gateways'}`,
      iata: a.code,
      prefix: a.prefix,
      description: `${a.name} (IATA ${a.code}, AWB prefix ${a.prefix}) carried ${e.jobs} Links air-import ${e.jobs === 1 ? 'shipment' : 'shipments'} in the last 12 months, into ${gateways.join(', ') || 'Links gateways'}.`,
      fictional: false,
      shipments: e.jobs,
    });
  }
  for (const o of SAMPLE_OPERATORS) {
    if (o.category !== 'Links office') continue;
    const gws = o.gateways.filter(g => live.includes(g));
    out.push({ ...o, gateways: /customer service/i.test(o.name) ? live : gws.length ? gws : o.gateways });
  }
  const list = out.sort((a, b) => (a.category === b.category ? (b.shipments ?? 0) - (a.shipments ?? 0) || a.name.localeCompare(b.name) : a.category === 'Airline' ? -1 : 1));
  opCache = { at: snap.loadedAt, list };
  return list;
}

/* ───────── gateways & stats ───────── */

function gatewayVolumes(snap: Snapshot, now: number): { code: string; jobs: number }[] {
  const from = addDays(today(now), -365);
  const n = new Map<string, number>();
  for (const j of snap.jobs) {
    const d = j.arrDate ?? j.opened;
    if (!j.gateway || !d || d < from) continue;
    n.set(j.gateway, (n.get(j.gateway) ?? 0) + 1);
  }
  return [...n].map(([code, jobs]) => ({ code, jobs })).sort((a, b) => b.jobs - a.jobs || a.code.localeCompare(b.code));
}

/* ───────── the source ───────── */

export const liveSource: DataSource = {
  mode: 'live',
  get capabilities() { return capabilities(); },

  listFlights,

  async getFlight(id) {
    const snap = await getSnapshot();
    const g = snap.flightById.get(id);
    if (!g) return null;
    const now = Date.now();
    const st = (await statusesFor([g], now)).get(g.id);
    return { flight: toFlight(g, now, st), consol: [] };
  },

  async findFlightsByNumber(no, date) {
    const p = parseFlightNo(no);
    if (!p.ok) return null;
    const key = p.compact.replace(/(\d)[A-Z]$/, '$1');
    const snap = await getSnapshot();
    const now = Date.now();
    const t = today(now);
    const list = snap.flightsByNo.get(key) ?? [];
    let d = date;
    if (!d && list.length) {
      d = [...new Set(list.map(g => g.date))].sort((a, b) => {
        const da = daysBetween(t, a), db = daysBetween(t, b);
        return Math.abs(da) - Math.abs(db) || db - da;
      })[0];
    }
    const hits = d ? list.filter(g => g.date === d || g.flightDate === d) : [];
    const rows = (await flightsFor(hits, now)).map(x => toRow(x.f, x.st));
    return { no: key, date: d ?? t, flights: rows };
  },

  track,

  async listOperators(q: OperatorQuery) {
    const snap = await getSnapshot();
    const all = operators(snap, Date.now());
    const pageSize = q.pageSize ?? PAGE;
    const text = q.q?.trim().toLowerCase();
    const base = all.filter(o =>
      (!q.gateway || o.gateways.includes(q.gateway)) &&
      (!text || [o.name, o.category, o.location, o.description, o.iata, o.prefix, ...o.gateways, ...(o.services ?? [])].filter(Boolean).join(' ').toLowerCase().includes(text)),
    );
    const counts = new Map<OperatorCategory, number>();
    for (const o of base) counts.set(o.category, (counts.get(o.category) ?? 0) + 1);
    const filtered = q.category ? base.filter(o => o.category === q.category) : base;
    const pages = Math.max(1, Math.ceil(filtered.length / pageSize));
    const page = Math.min(Math.max(1, q.page ?? 1), pages);
    return {
      rows: filtered.slice((page - 1) * pageSize, page * pageSize).map(o => ({ slug: o.slug, name: o.name, category: o.category, gateways: o.gateways, location: o.location, iata: o.iata, prefix: o.prefix, fictional: o.fictional, shipments: o.shipments })),
      total: filtered.length,
      page,
      pageSize,
      categories: OPERATOR_CATEGORIES.filter(c => counts.has(c)).map(c => ({ name: c, count: counts.get(c)! })),
    };
  },

  async getOperator(slug) {
    const snap = await getSnapshot();
    return operators(snap, Date.now()).find(o => o.slug === slug) ?? null;
  },

  async listConsol(origin) {
    const snap = await getSnapshot();
    const all = lanes(snap, Date.now());
    const o = origin?.toUpperCase();
    const counts = new Map<string, { a: Airport; count: number }>();
    for (const l of all) {
      const k = l.origin.iata;
      const e = counts.get(k) ?? { a: l.origin, count: 0 };
      e.count++;
      counts.set(k, e);
    }
    return {
      services: [],
      lanes: all.filter(l => !o || l.origin.iata === o),
      windowDays: LANE_DAYS,
      origins: [...counts.values()].sort((a, b) => b.count - a.count || a.a.city.localeCompare(b.a.city)).map(({ a, count }) => ({ ...a, count })),
      updatedAt: toZonedIso(snap.loadedAt),
    };
  },

  async getStats(): Promise<Stats> {
    const snap = await getSnapshot();
    const now = Date.now();
    const t = today(now);
    const monday = addDays(t, 1 - isoWeekday(t));
    const sunday = addDays(monday, 6);
    const week = snap.flights.filter(g => g.date >= monday && g.date <= sunday);
    const todays = await flightsFor(snap.flightsByDate.get(t) ?? [], now);
    const gws = gatewayVolumes(snap, now).map(g => g.code);
    return {
      date: t,
      updatedAt: toZonedIso(snap.loadedAt),
      weekStart: monday,
      weekEnd: sunday,
      inboundToday: todays.length,
      freightersToday: todays.filter(x => x.f.kind === 'freighter').length,
      bellyToday: todays.filter(x => x.f.kind === 'belly').length,
      landedToday: todays.filter(x => x.f.status === 'Landed' || x.f.status === 'Arrived').length,
      consolFlightsWeek: week.filter(g => g.consols > 0).length,
      consolMawbsWeek: week.reduce((n, g) => n + g.consols, 0),
      tonnesWeek: Math.round(week.reduce((n, g) => n + g.kg, 0) / 100) / 10,
      consolTonnesWeek: Math.round(week.reduce((n, g) => n + g.consolKg, 0) / 100) / 10,
      onTimePct: null,
      byGateway: gws.map(code => {
        const list = todays.filter(x => x.g.gateway === code);
        return { gateway: code, inboundToday: list.length, freightersToday: list.filter(x => x.f.kind === 'freighter').length, consolToday: list.filter(x => x.g.consols > 0).length };
      }),
      capabilities: capabilities(),
    };
  },

  async listGateways(): Promise<GatewayInfo[]> {
    const snap = await getSnapshot();
    const now = Date.now();
    const t = today(now);
    const todayCount = new Map<string, number>();
    for (const g of snap.flightsByDate.get(t) ?? []) todayCount.set(g.gateway, (todayCount.get(g.gateway) ?? 0) + 1);
    return gatewayVolumes(snap, now).map(({ code }) => ({ code, city: airportCity(code), country: airportInfo(code)?.country ?? '', inboundToday: todayCount.get(code) ?? 0 }))
      .sort((a, b) => b.inboundToday - a.inboundToday); // stable: ties keep the 12-month volume order
  },
};
