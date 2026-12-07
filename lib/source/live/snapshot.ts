/**
 * In-memory snapshot of every Links air-import job (safe columns only), refreshed from the ERP.
 *
 * - Loaded with three parameterised SELECTs (jobs, documents-received dates, delivery dates); nothing else
 *   touches the database, and no request queries the ERP directly.
 * - Refreshed when older than 10 min, stale-while-revalidate: the old snapshot keeps being served while ONE
 *   refresh runs. A failed refresh keeps the last snapshot and logs one line. If the very first load fails,
 *   callers get SnapshotUnavailableError (pages show "data temporarily unavailable") and the next attempt
 *   waits 30 s.
 * - Selected columns: job date, branch, MAWB, HAWB, flight number/date, ETA, ATA, origin port codes and
 *   names, pieces, gross weight, the Bill of Entry DATE (only when a BoE number exists; the number itself
 *   is never selected), final-destination date, plus document and delivery dates. No party names,
 *   addresses, goods, values, remarks or staff columns.
 */
import 'server-only';
import { SnapshotUnavailableError } from '../errors';
import type { AirlineRef } from '../../types';
import { siteToday } from '../../time';
import { dbErrorLine, select } from './db';
import { airlineForPrefix, dmyDate, flightAirline, gatewayOf, normaliseFlightNo, normHawb, normMawb, originOf, sqlDate, type FlightNo, type OriginRef } from './mapping';

const TTL = 10 * 60_000;
const RETRY_AFTER_FAIL = 30_000;

export interface Job {
  /** Internal ERP key: used only to join the sub-tables, never exposed. */
  id: number;
  opened: string | null;
  gateway: string;
  /** 11 digits, or '' when the job has no valid MAWB. */
  mawb: string;
  prefix: string;
  /** Normalised house bill ('' = direct). */
  hawb: string;
  /** Carrier from the MAWB prefix. */
  awbAirline: AirlineRef;
  flight: FlightNo | null;
  flightDate: string | null;
  eta: string | null;
  ata: string | null;
  /** Arrival date at the gateway used for the board: the ETA when plausible, else the flight date. */
  arrDate: string | null;
  origin: OriginRef;
  pieces: number;
  kg: number;
  boe: string | null;
  finalDest: string | null;
  docs: string | null;
  delivered: string | null;
}

export interface MawbInfo { jobs: Job[]; houses: number; consol: boolean }

export interface FlightGroup {
  /** "{flightDate}-arr-{gateway}-{flightNo}-{origin}", e.g. "2026-11-30-arr-AMD-EK110-MLA". */
  id: string;
  fn: FlightNo;
  airline: AirlineRef;
  flightDate: string;
  /** Board date (arrival date at the gateway). */
  date: string;
  gateway: string;
  origin: OriginRef;
  jobs: Job[];
  mawbs: number;
  consols: number;
  consolKg: number;
  pieces: number;
  kg: number;
  ata: string | null;
}

export interface Snapshot {
  loadedAt: number;
  jobs: Job[];
  byMawb: Map<string, MawbInfo>;
  byHawb: Map<string, Job[]>;
  flights: FlightGroup[];
  flightById: Map<string, FlightGroup>;
  flightsByDate: Map<string, FlightGroup[]>;
  flightsByNo: Map<string, FlightGroup[]>;
  /** Board dates that have flights, ascending. */
  dates: string[];
}

export { SnapshotUnavailableError };

interface JobRow {
  id: number; opened: string | null; branch: string | null; mawb_raw: string | null; hawb_raw: string | null; flight_raw: string | null;
  flight_date: string | null; eta: string | null; ata: string | null;
  pol: string | null; pol_name: string | null; pol_country: string | null; shp: string | null; shp_name: string | null; shp_country: string | null;
  pieces: number | null; gross_kg: number | null; boe_date: string | null; final_dest: string | null;
}

const AIR = { mode: 'Air' };
const AIR_JOBS = `SELECT i.pk_ImpoterId FROM dbo.TBL_IMP_IMPORT i WITH (NOLOCK) WHERE i.Mode = @mode AND ISNULL(i.Doc_Cancel, 'N') <> 'Y'`;

const SQL_JOBS = `
SELECT i.pk_ImpoterId AS id,
       CONVERT(char(10), i.Import_Date, 120) AS opened,
       RTRIM(b.citycode) AS branch,
       i.Mbl_Mabl_NO AS mawb_raw,
       i.Bbl_Habl_NO AS hawb_raw,
       i.FightNo AS flight_raw,
       CONVERT(char(10), i.FightDate, 120) AS flight_date,
       CONVERT(char(10), i.Exp_Arrival_Date, 120) AS eta,
       CONVERT(char(10), i.Act_Arrival_Date, 120) AS ata,
       RTRIM(i.fk_ArrivalPort) AS pol, RTRIM(pl.city_name) AS pol_name, RTRIM(pl.city_country) AS pol_country,
       RTRIM(i.fk_ShipmentPort) AS shp, RTRIM(sp.city_name) AS shp_name, RTRIM(sp.city_country) AS shp_country,
       CAST(ISNULL(i.NumOfPkg1, 0) AS float) AS pieces,
       CAST(ISNULL(i.GrossWt, 0) AS float) AS gross_kg,
       CASE WHEN LTRIM(RTRIM(ISNULL(i.Bill_EntryNO, ''))) <> '' THEN CONVERT(char(10), i.BoeDt, 120) END AS boe_date,
       CONVERT(char(10), i.ARRV_DTFINALDEST, 120) AS final_dest
FROM dbo.TBL_IMP_IMPORT i WITH (NOLOCK)
LEFT JOIN dbo.city b WITH (NOLOCK) ON b.citycode1 = i.citycode1
LEFT JOIN dbo.city_master pl WITH (NOLOCK) ON pl.city_code = i.fk_ArrivalPort
LEFT JOIN dbo.city_master sp WITH (NOLOCK) ON sp.city_code = i.fk_ShipmentPort
WHERE i.Mode = @mode AND ISNULL(i.Doc_Cancel, 'N') <> 'Y'`;

const SQL_DOCS = `SELECT r.fk_ImpoterId AS id, r.DateOfRODdt AS d FROM dbo.Tbl_Imp_Mst_DateOfROD r WITH (NOLOCK) WHERE r.fk_ImpoterId IN (${AIR_JOBS})`;
const SQL_DELIVERY = `SELECT d.fk_ImpoterId AS id, d.DelDate AS d FROM dbo.Tbl_Imp_Mst_Delivery d WITH (NOLOCK) WHERE d.fk_ImpoterId IN (${AIR_JOBS})`;

const daysApart = (a: string, b: string) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86400000);
const round1 = (n: number) => Math.round(n * 10) / 10;

async function load(): Promise<Snapshot> {
  const [rows, docRows, dlvRows] = await Promise.all([
    select<JobRow>(SQL_JOBS, AIR),
    select<{ id: number; d: string | null }>(SQL_DOCS, AIR),
    select<{ id: number; d: string | null }>(SQL_DELIVERY, AIR),
  ]);
  const docs = new Map<number, string>(), dlv = new Map<number, string>();
  for (const r of docRows) { const d = dmyDate(r.d); if (d && (!docs.has(r.id) || d < docs.get(r.id)!)) docs.set(r.id, d); }
  for (const r of dlvRows) { const d = dmyDate(r.d); if (d && (!dlv.has(r.id) || d > dlv.get(r.id)!)) dlv.set(r.id, d); }

  const jobs: Job[] = rows.map(r => {
    const mawb = normMawb(r.mawb_raw);
    const prefix = mawb.slice(0, 3);
    const awbAirline = airlineForPrefix(prefix);
    const flightDate = sqlDate(r.flight_date), eta = sqlDate(r.eta), ata = sqlDate(r.ata);
    const etaOk = eta && flightDate && eta >= flightDate && daysApart(flightDate, eta) <= 10;
    return {
      id: r.id,
      opened: sqlDate(r.opened),
      gateway: gatewayOf(r.branch),
      mawb,
      prefix,
      hawb: normHawb(r.hawb_raw),
      awbAirline,
      flight: normaliseFlightNo(r.flight_raw, awbAirline),
      flightDate,
      eta,
      ata: ata && flightDate && ata < flightDate ? null : ata,
      arrDate: etaOk ? eta : flightDate ?? eta,
      origin: originOf(r.pol, r.pol_name, r.pol_country, r.shp, r.shp_name, r.shp_country),
      pieces: Math.max(0, Math.round(Number(r.pieces) || 0)),
      kg: Math.max(0, round1(Number(r.gross_kg) || 0)),
      boe: sqlDate(r.boe_date),
      finalDest: sqlDate(r.final_dest),
      docs: docs.get(r.id) ?? null,
      delivered: dlv.get(r.id) ?? null,
    };
  });
  return index(jobs);
}

function index(jobs: Job[]): Snapshot {
  const byMawb = new Map<string, MawbInfo>();
  const byHawb = new Map<string, Job[]>();
  for (const j of jobs) {
    if (j.mawb) {
      const m = byMawb.get(j.mawb) ?? { jobs: [], houses: 0, consol: false };
      m.jobs.push(j);
      byMawb.set(j.mawb, m);
    }
    if (j.hawb.length >= 3) (byHawb.get(j.hawb) ?? byHawb.set(j.hawb, []).get(j.hawb)!).push(j);
  }
  for (const m of byMawb.values()) {
    const houses = new Set(m.jobs.map(j => j.hawb).filter(Boolean)).size;
    m.consol = m.jobs.length > 1 || houses > 0;
    m.houses = houses || (m.consol ? m.jobs.length : 0);
  }

  const groups = new Map<string, FlightGroup>();
  for (const j of jobs) {
    if (!j.flight || !j.flightDate || !j.arrDate || !j.gateway) continue;
    const originKey = j.origin.iata || 'XXX';
    const id = `${j.flightDate}-arr-${j.gateway}-${j.flight.compact}-${originKey}`;
    let g = groups.get(id);
    if (!g) {
      g = { id, fn: j.flight, airline: flightAirline(j.flight, j.awbAirline), flightDate: j.flightDate, date: j.arrDate, gateway: j.gateway, origin: j.origin, jobs: [], mawbs: 0, consols: 0, consolKg: 0, pieces: 0, kg: 0, ata: null };
      groups.set(id, g);
    }
    g.jobs.push(j);
    if (j.arrDate > g.date) g.date = j.arrDate;
    if (j.ata && (!g.ata || j.ata > g.ata)) g.ata = j.ata;
    g.pieces += j.pieces;
    g.kg = round1(g.kg + j.kg);
  }
  for (const g of groups.values()) {
    const mawbs = new Set(g.jobs.map(j => j.mawb).filter(Boolean));
    g.mawbs = mawbs.size;
    for (const m of mawbs) {
      if (!byMawb.get(m)?.consol) continue;
      g.consols++;
      g.consolKg = round1(g.consolKg + g.jobs.filter(j => j.mawb === m).reduce((n, j) => n + j.kg, 0));
    }
  }
  const flights = [...groups.values()].sort((a, b) => a.date.localeCompare(b.date) || a.fn.compact.localeCompare(b.fn.compact) || a.origin.iata.localeCompare(b.origin.iata));
  const flightById = new Map(flights.map(f => [f.id, f]));
  const flightsByDate = new Map<string, FlightGroup[]>();
  const flightsByNo = new Map<string, FlightGroup[]>();
  for (const f of flights) {
    (flightsByDate.get(f.date) ?? flightsByDate.set(f.date, []).get(f.date)!).push(f);
    (flightsByNo.get(f.fn.compact) ?? flightsByNo.set(f.fn.compact, []).get(f.fn.compact)!).push(f);
  }
  return { loadedAt: Date.now(), jobs, byMawb, byHawb, flights, flightById, flightsByDate, flightsByNo, dates: [...flightsByDate.keys()].sort() };
}

/* ───────── cache: globalThis, single flight, stale-while-revalidate ───────── */

interface Holder { snap: Snapshot | null; loading: Promise<Snapshot> | null; failedAt: number }
declare global {
  var __linksAirSnapshot: Holder | undefined;
}
const H: Holder = (globalThis.__linksAirSnapshot ??= { snap: null, loading: null, failedAt: 0 });

function refresh(): Promise<Snapshot> {
  H.loading ??= load()
    .then(s => {
      H.snap = s;
      H.failedAt = 0;
      return s;
    })
    .catch(err => {
      H.failedAt = Date.now();
      console.error(`[links] live snapshot refresh failed: ${dbErrorLine(err)}`);
      if (H.snap) return H.snap;
      throw new SnapshotUnavailableError();
    })
    .finally(() => { H.loading = null; });
  return H.loading;
}

/** The current snapshot (never older than ~10 min plus one refresh). Throws SnapshotUnavailableError only before the first successful load. */
export async function getSnapshot(): Promise<Snapshot> {
  // Never touch the database during `next build` (live pages are rendered per request anyway).
  if (process.env.NEXT_PHASE === 'phase-production-build') throw new SnapshotUnavailableError();
  const now = Date.now();
  if (H.snap) {
    if (now - H.snap.loadedAt > TTL && !H.loading && now - H.failedAt > RETRY_AFTER_FAIL) void refresh().catch(() => undefined);
    return H.snap;
  }
  if (H.loading) return H.loading;
  if (now - H.failedAt < RETRY_AFTER_FAIL) throw new SnapshotUnavailableError();
  return refresh();
}

/** Today on the site clock (exported so every live module agrees). */
export const today = (now = Date.now()) => siteToday(now);
