/**
 * Sample shipment / tracking generator.
 *
 * Resolution order for a MAWB:
 *  1. A Links consol on a board flight between today−7 and today+3 → legs follow that flight (linked by flightId).
 *  2. A canonical consol MAWB (see consol.ts key scheme) not on the board → consol, delivered or booked, legs unlinked.
 *  3. Any other valid MAWB → a direct shipment seeded by the number: in transit on today's board (linked),
 *     delivered a few days ago, or booked for the coming days.
 * A HAWB maps to its consol key → canonical MAWB → the same shipment as tracking that MAWB.
 */
import type { AirlineRef, Airport, FlightKind, GatewayCode, House, Leg, Milestone, MilestoneCode, Party, Shipment, ShipmentStatus, ShipmentSummary } from '../../types';
import { Rng } from '../../rng';
import { addDays, siteToday, toZonedIso, zonedDate, zonedParts, zonedWallToMs } from '../../time';
import { AIRLINE_BY_PREFIX, AIRLINES, AIRPORTS, blockMin, CN_SHIPPER_A, CN_SHIPPER_B, COMMODITIES, DELIVERY_CITIES, GEN_SHIPPER_A, GEN_SHIPPER_B, HUB_OF, IN_SHIPPER_A, IN_SHIPPER_B, CONSIGNEE_A, CONSIGNEE_B, pubAirport } from './ref';
import { canonicalMawb, consolTotals, hawbOf, houseCount, houseFigures, isCanonicalMawb, keyOfMawb, serviceById, serviceMatches, SERVICES, type ServiceDef } from './consol';
import { allRoutes, type BaseFlight, dayBase } from './flights';

const MIN = 60000;
const iso = (ms: number) => toZonedIso(ms);
const round5 = (ms: number) => Math.round(ms / (5 * MIN)) * 5 * MIN;
/** Moves an instant forward into site-zone office hours (08:00–19:00); never moves it back. */
function officeHours(ms: number, r: Rng): number {
  const h = zonedParts(ms).h, date = zonedDate(ms);
  if (h < 8) return zonedWallToMs(date, 480 + 5 * r.int(0, 10));
  if (h >= 19) return zonedWallToMs(addDays(date, 1), 480 + 5 * r.int(0, 10));
  return ms;
}

/* ───────── parties & commodities ───────── */

type Zone = 'India' | 'China' | 'Other';
const zoneOf = (iata: string): Zone => {
  const a = AIRPORTS[iata];
  if (a.region === 'India') return 'India';
  if (['China', 'Hong Kong SAR', 'Taiwan'].includes(a.country)) return 'China';
  return 'Other';
};

function shipperFor(r: Rng, origin: string): Party {
  const z = zoneOf(origin), a = AIRPORTS[origin];
  const name = z === 'India' ? `${r.pick(IN_SHIPPER_A)} ${r.pick(IN_SHIPPER_B)} Pvt Ltd` : z === 'China' ? `${r.pick(CN_SHIPPER_A)} ${r.pick(CN_SHIPPER_B)}` : `${r.pick(GEN_SHIPPER_A)} ${r.pick(GEN_SHIPPER_B)}`;
  return { name, city: a.city, country: a.country };
}
function consigneeFor(r: Rng, gw: GatewayCode): Party {
  const a = AIRPORTS[gw];
  return { name: `${r.pick(CONSIGNEE_A)} ${r.pick(CONSIGNEE_B)}`, city: r.pick(DELIVERY_CITIES[gw] ?? [a.city]), country: a.country };
}

export function houseOf(S: number, i: number, origin: string, gw: GatewayCode): House {
  const r = new Rng(`house-party|${S}|${i}`);
  const f = houseFigures(S, i);
  return { hawb: hawbOf(S, i), shipper: shipperFor(r, origin), consignee: consigneeFor(r, gw), pieces: f.pieces, weightKg: f.weightKg, commodity: r.pick(COMMODITIES[zoneOf(origin)]) };
}

/* ───────── legs ───────── */

interface LegSpec {
  flightNo: string; airline: AirlineRef; from: string; to: string;
  schedDep: number; schedArr: number; delayMin: number; cancelled?: boolean;
  flightId?: string; kind?: FlightKind; aircraft?: string;
}

/** Leg spec for the part of a board arrival that starts at `from` (its origin or its via stop). */
function boardLeg(b: BaseFlight, from: string, link: boolean): LegSpec {
  const schedDep = from === b.otherEnd ? b.schedMs - b.durationMin * MIN : b.schedMs - blockMin(from, b.gateway) * MIN;
  return { flightNo: b.flightNo, airline: b.airline, from, to: b.gateway, schedDep, schedArr: b.schedMs, delayMin: b.delayMin, cancelled: b.cancelled, flightId: link ? b.id : undefined, kind: b.kind, aircraft: b.aircraft };
}

/** Fictional feeder flight into a hub, landing 4–10 h before the main leg departs. */
function feederLeg(r: Rng, airline: AirlineRef, origin: string, hub: string, mainDep: number): LegSpec {
  const schedArr = round5(mainDep - r.int(240, 600) * MIN);
  return {
    flightNo: `${airline.code} ${r.int(800, 999)}`, airline, from: origin, to: hub,
    schedDep: schedArr - blockMin(origin, hub) * MIN, schedArr,
    delayMin: r.chance(0.8) ? r.int(-5, 10) : r.int(15, 60), kind: 'belly', aircraft: r.pick(['B777-300ER', 'A350-900', 'B787-9', 'A330-300']),
  };
}

function toLegs(specs: LegSpec[], now: number): Leg[] {
  return specs.map((s, i) => {
    const dep = s.schedDep + s.delayMin * MIN, arr = s.schedArr + s.delayMin * MIN;
    const status = s.cancelled ? 'Cancelled' : now >= arr ? 'Arrived' : now >= dep ? 'Departed' : 'Planned';
    return {
      seq: i + 1, flightNo: s.flightNo, airline: s.airline, from: pubAirport(s.from), to: pubAirport(s.to),
      schedDep: iso(s.schedDep), schedArr: iso(s.schedArr),
      estDep: status === 'Planned' && s.delayMin ? iso(dep) : undefined,
      estArr: status !== 'Arrived' && s.delayMin ? iso(arr) : undefined,
      actualDep: status === 'Departed' || status === 'Arrived' ? iso(dep) : undefined,
      actualArr: status === 'Arrived' ? iso(arr) : undefined,
      status, flightId: s.flightId, kind: s.kind, aircraft: s.aircraft, timeKnown: true,
    };
  });
}

/* ───────── milestones ───────── */

const LABEL: Record<MilestoneCode, string> = {
  BKD: 'Booked', RCS: 'Received from shipper', MAN: 'Manifested', DEP: 'Departed', ARR: 'Arrived',
  RCF: 'Received from flight at handler', NFD: 'Consignee notified', AWD: 'Documents handed to customs broker',
  CCD: 'Customs cleared', DLV: 'Delivered', BOE: 'Customs declaration filed', FDA: 'At final destination',
};

function milestones(r: Rng, specs: LegSpec[], gw: GatewayCode, now: number): { list: Milestone[]; status: ShipmentStatus; eta: number; deliveredAt?: number } {
  const first = specs[0], last = specs[specs.length - 1];
  const t0 = first.schedDep;
  const ev: { code: MilestoneCode; t: number; loc: string; leg?: number; final?: boolean }[] = [
    { code: 'BKD', t: round5(t0 - r.int(36, 96) * 60 * MIN), loc: first.from },
    { code: 'RCS', t: round5(t0 - r.int(8, 26) * 60 * MIN), loc: first.from },
    { code: 'MAN', t: round5(t0 - r.int(150, 300) * MIN), loc: first.from },
  ];
  specs.forEach((s, i) => {
    ev.push({ code: 'DEP', t: s.schedDep + s.delayMin * MIN, loc: s.from, leg: i + 1 });
    ev.push({ code: 'ARR', t: s.schedArr + s.delayMin * MIN, loc: s.to, leg: i + 1, final: i === specs.length - 1 });
  });
  const eta = last.schedArr + last.delayMin * MIN;
  const rcf = round5(eta + (last.kind === 'freighter' ? r.int(90, 240) : r.int(150, 360)) * MIN);
  const nfd = round5(rcf + r.int(30, 120) * MIN);
  const awd = officeHours(round5(nfd + r.int(45, 180) * MIN), r);
  const ccd = officeHours(round5(awd + r.int(90, 600) * MIN), r);
  const dlv = officeHours(round5(ccd + r.int(180, 1440) * MIN), r);
  ev.push({ code: 'RCF', t: rcf, loc: gw }, { code: 'NFD', t: nfd, loc: gw }, { code: 'AWD', t: awd, loc: gw }, { code: 'CCD', t: ccd, loc: gw }, { code: 'DLV', t: dlv, loc: gw });

  let status: ShipmentStatus = 'Booked';
  const list: Milestone[] = ev.map(e => {
    const done = e.t <= now;
    if (done) {
      status = e.code === 'ARR' ? (e.final ? 'Arrived' : 'In transit') : e.code === 'DEP' ? 'In transit' : STATUS_OF[e.code];
    }
    return { code: e.code, label: e.code === 'DEP' || e.code === 'ARR' ? `${LABEL[e.code]} ${e.loc}` : LABEL[e.code], location: e.loc, at: done ? iso(e.t) : undefined, est: done ? undefined : iso(e.t), done, leg: e.leg, timeKnown: true };
  });
  return { list, status, eta, deliveredAt: dlv <= now ? dlv : undefined };
}

const STATUS_OF: Record<MilestoneCode, ShipmentStatus> = {
  BKD: 'Booked', RCS: 'Received', MAN: 'Manifested', DEP: 'In transit', ARR: 'Arrived', RCF: 'At handler', NFD: 'Notified', AWD: 'In customs', CCD: 'Customs cleared', DLV: 'Delivered', BOE: 'In customs', FDA: 'Arrived',
};

/* ───────── shipment assembly ───────── */

interface Build {
  mawb: string; airline: AirlineRef; mode: 'consol' | 'direct'; key?: number;
  origin: string; gw: GatewayCode; specs: LegSpec[]; seed: string;
}

function assemble(x: Build, now: number): Shipment {
  const r = new Rng(x.seed);
  const gwInfo = AIRPORTS[x.gw];
  let pieces: number, weightKg: number, volumeM3: number, chargeableKg: number, shipper: Party, consignee: Party, commodity: string, deliveryCity: string;
  if (x.mode === 'consol' && x.key != null) {
    const t = consolTotals(x.key);
    ({ pieces, weightKg, volumeM3, chargeableKg } = t);
    const o = AIRPORTS[x.origin];
    shipper = { name: `Links consolidation, ${o.city}`, city: o.city, country: o.country };
    consignee = { name: `Links import desk (${x.gw})`, city: gwInfo.city, country: gwInfo.country };
    commodity = 'Consolidated cargo';
    deliveryCity = gwInfo.city;
  } else {
    pieces = r.int(1, 48);
    weightKg = Math.round(pieces * r.range(6, 60));
    volumeM3 = Math.round((weightKg / r.range(120, 280)) * 100) / 100;
    chargeableKg = Math.max(weightKg, Math.round(volumeM3 * 166.67));
    shipper = shipperFor(r, x.origin);
    consignee = consigneeFor(r, x.gw);
    commodity = r.pick(COMMODITIES[zoneOf(x.origin)]);
    deliveryCity = consignee.city;
  }
  const m = milestones(r, x.specs, x.gw, now);
  const hawbs = x.mode === 'consol' && x.key != null ? Array.from({ length: houseCount(x.key) }, (_, i) => hawbOf(x.key!, i + 1)) : [];
  return {
    mawb: x.mawb,
    hawbs,
    houses: hawbs.length,
    mode: x.mode,
    airline: x.airline,
    shipper,
    consignee,
    origin: pubAirport(x.origin),
    destination: pubAirport(x.gw) as Airport & { iata: GatewayCode },
    deliveryCity,
    pieces, weightKg, chargeableKg, volumeM3, commodity,
    legs: toLegs(x.specs, now),
    milestones: m.list,
    status: m.status,
    eta: iso(m.eta),
    deliveredAt: m.deliveredAt != null ? iso(m.deliveredAt) : undefined,
    updatedAt: iso(now),
    timeKnown: true,
  };
}

/** Legs for a consol of `svc` riding board flight `b`. */
function consolSpecs(r: Rng, b: BaseFlight, svc: ServiceDef, link: boolean): LegSpec[] {
  const hub = svc.via ?? svc.origin;
  const main = boardLeg(b, hub, link);
  return svc.via ? [feederLeg(r, b.airline, svc.origin, svc.via, main.schedDep), main] : [main];
}

export function boardConsolShipment(b: BaseFlight, c: { mawb: string; key: number; serviceId: string }, now: number): Shipment {
  const svc = serviceById(c.serviceId);
  const r = new Rng(`legs|${c.mawb}`);
  return assemble({ mawb: c.mawb, airline: b.airline, mode: 'consol', key: c.key, origin: svc.origin, gw: b.gateway, specs: consolSpecs(r, b, svc, true), seed: `ship|${c.mawb}` }, now);
}

/* index of consols on the board around today */
let indexCache: { day: string; map: Map<string, { b: BaseFlight; c: BaseFlight['consol'][number] }> } | null = null;
function consolIndex(now: number) {
  const today = siteToday(now);
  if (indexCache?.day === today) return indexCache.map;
  const map = new Map<string, { b: BaseFlight; c: BaseFlight['consol'][number] }>();
  for (let k = -7; k <= 3; k++) for (const b of dayBase(addDays(today, k))) for (const c of b.consol) map.set(c.mawb, { b, c });
  indexCache = { day: today, map };
  return map;
}

/** Finds a usable inbound board flight on one of `dates` (tried in order) satisfying `ok`. */
function findFlight(r: Rng, dates: string[], ok: (b: BaseFlight) => boolean): BaseFlight | null {
  for (const d of dates) {
    const list = dayBase(d).filter(b => b.direction === 'arr' && !b.cancelled && !b.divertTo && ok(b));
    if (list.length) return r.pick(list);
  }
  return null;
}

const shuffled = (r: Rng, arr: string[]) => arr.map(v => ({ v, k: r.next() })).sort((a, b) => a.k - b.k).map(x => x.v);
const pastDates = (r: Rng, today: string) => shuffled(r, [-3, -4, -5, -6, -7, -8, -9].map(k => addDays(today, k)));
const futureDates = (r: Rng, today: string) => shuffled(r, [2, 3, 4, 5, 6].map(k => addDays(today, k)));

function genericShipment(mawb: string, now: number): Shipment {
  const r = new Rng(`mawb|${mawb}`);
  const today = siteToday(now);
  const prefix = mawb.slice(0, 3);

  if (isCanonicalMawb(mawb)) {
    const key = keyOfMawb(mawb);
    const airline = AIRLINE_BY_PREFIX[prefix];
    const svcs = SERVICES.filter(s => s.carrier === airline.code);
    const svc = r.pick(svcs);
    const dates = r.chance(0.6) ? pastDates(r, today) : futureDates(r, today);
    const b = findFlight(r, dates, x => serviceMatches(svc, { airline: x.airline.code, gateway: x.gateway, otherEnd: x.otherEnd, via: x.via }));
    if (b) return assemble({ mawb, airline, mode: 'consol', key, origin: svc.origin, gw: b.gateway, specs: consolSpecs(r, b, svc, false), seed: `ship|${mawb}` }, now);
  }

  const known = AIRLINE_BY_PREFIX[prefix];
  const flying = new Set(allRoutes().map(x => x.airline.code));
  // Unknown prefixes (or carriers not on our board) still get a deterministic shipment, operated by a board carrier.
  const operator = known && flying.has(known.code) ? known : AIRLINES[r.pick([...flying].sort())];
  const airline: AirlineRef = known ?? { code: '', name: `Carrier with AWB prefix ${prefix}`, prefix };
  const x = r.next();
  const tries = x < 0.45 ? [[today], pastDates(r, today), futureDates(r, today)] : x < 0.8 ? [pastDates(r, today), [today], futureDates(r, today)] : [futureDates(r, today), [today], pastDates(r, today)];
  let b: BaseFlight | null = null;
  for (const dates of tries) { b = findFlight(r, dates, f => f.airline.code === operator.code); if (b) break; }
  if (!b) b = findFlight(r, [today, addDays(today, 1), addDays(today, -1)], () => true)!;
  const hub = HUB_OF[b.airline.code];
  const feederFrom = hub && hub === (b.via ?? b.otherEnd) && r.chance(0.6)
    ? r.pick(b.airline.code === 'ET' ? ['NBO', 'JNB'] : ['FRA', 'CDG', 'AMS', 'LHR', 'LUX', 'JFK', 'HKG', 'SIN'].filter(c => c !== b!.otherEnd))
    : null;
  // Direct shipments are not consols, so linking them to any board flight stays consistent with Flight.consolMawbs.
  const main = boardLeg(b, b.otherEnd, true);
  const specs = feederFrom && feederFrom !== b.otherEnd ? [feederLeg(r, b.airline, feederFrom, b.otherEnd, main.schedDep), main] : [main];
  return assemble({ mawb, airline, mode: 'direct', origin: specs[0].from, gw: b.gateway, specs, seed: `ship|${mawb}` }, now);
}

/** Shipment for a valid "PPP-SSSSSSSS" MAWB. Deterministic for a given day. */
export function shipmentFor(mawb: string, now: number): Shipment {
  const hit = consolIndex(now).get(mawb);
  return hit ? boardConsolShipment(hit.b, hit.c, now) : genericShipment(mawb, now);
}

/** HAWB → { shipment, house } or null when the house index does not exist for that consol. */
export function shipmentForHawb(hawb: string, now: number): { shipment: Shipment; house: House } | null {
  const S = Number(hawb.slice(3, 8)), i = Number(hawb.slice(8));
  if (i < 1 || i > houseCount(S)) return null;
  const shipment = shipmentFor(canonicalMawb(S), now);
  return { shipment, house: houseOf(S, i, shipment.origin.iata, shipment.destination.iata) };
}

export function summarize(s: Shipment): ShipmentSummary {
  return { mawb: s.mawb, mode: s.mode, origin: s.origin, destination: s.destination.iata, pieces: s.pieces, weightKg: s.weightKg, houses: s.hawbs.length, status: s.status, commodity: s.commodity, eta: s.eta };
}
