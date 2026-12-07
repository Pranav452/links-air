/** Links weekly consol services into the sample gateways (sample) and the consol key scheme shared by flights and shipments. */
import type { ConsolService, GatewayCode } from '../../types';
import { makeMawb } from '../../refs';
import { Rng } from '../../rng';
import { addDays, hhmmToMin, isoWeekday, siteToday, toZonedIso, WEEKDAY_SHORT, zonedWallToMs } from '../../time';
import { AIRLINES, AIRPORTS, pubAirport } from './ref';

export interface ServiceDef {
  id: string;
  origin: string;
  carrier: string;
  via?: string;
  destinations: GatewayCode[];
  weekdays: number[];
  cutoffDaysBefore: number;
  cutoffTime: string;
  transitDays: number;
  notes: string;
}

export const SERVICES: ServiceDef[] = [
  { id: 'fra-lh-direct', origin: 'FRA', carrier: 'LH', destinations: ['BOM', 'DEL', 'BLR'], weekdays: [1, 3, 5], cutoffDaysBefore: 1, cutoffTime: '16:00', transitDays: 2, notes: 'Main-deck freighter capacity from Frankfurt for machinery, auto parts and pharma.' },
  { id: 'lux-cv-direct', origin: 'LUX', carrier: 'CV', destinations: ['BOM', 'DEL', 'BLR'], weekdays: [2, 5], cutoffDaysBefore: 1, cutoffTime: '14:00', transitDays: 2, notes: 'Freighter service from Luxembourg for oversize and palletised cargo.' },
  { id: 'hkg-cx-direct', origin: 'HKG', carrier: 'CX', destinations: ['BOM', 'DEL', 'DXB'], weekdays: [1, 3, 6], cutoffDaysBefore: 1, cutoffTime: '14:00', transitDays: 2, notes: 'South China electronics and e-commerce, consolidated in Hong Kong.' },
  { id: 'sin-sq-direct', origin: 'SIN', carrier: 'SQ', destinations: ['BOM', 'DEL', 'MAA', 'BLR'], weekdays: [2, 4, 7], cutoffDaysBefore: 1, cutoffTime: '15:00', transitDays: 2, notes: 'South-east Asia cargo trucked into Singapore for consolidation.' },
  { id: 'pvg-ca-direct', origin: 'PVG', carrier: 'CA', destinations: ['BOM', 'DEL', 'DXB'], weekdays: [1, 4, 6], cutoffDaysBefore: 1, cutoffTime: '12:00', transitDays: 2, notes: 'Shanghai freighter capacity for East China manufacturers.' },
  { id: 'ams-kl-direct', origin: 'AMS', carrier: 'KL', destinations: ['BOM', 'DEL'], weekdays: [1, 3, 5, 7], cutoffDaysBefore: 1, cutoffTime: '15:00', transitDays: 2, notes: 'Belly capacity from Amsterdam. Best for urgent samples and spares.' },
  { id: 'cdg-af-direct', origin: 'CDG', carrier: 'AF', destinations: ['BOM', 'DEL'], weekdays: [2, 4, 6], cutoffDaysBefore: 1, cutoffTime: '16:00', transitDays: 2, notes: 'Paris belly capacity for perfumes, cosmetics and luxury goods.' },
  { id: 'lhr-ai-direct', origin: 'LHR', carrier: 'AI', destinations: ['DEL', 'BOM', 'BLR'], weekdays: [1, 3, 5, 7], cutoffDaysBefore: 1, cutoffTime: '14:00', transitDays: 2, notes: 'Non-stop belly capacity from London. Includes UK e-commerce flows.' },
  { id: 'ist-tk-direct', origin: 'IST', carrier: 'TK', destinations: ['BOM', 'DEL', 'BLR', 'HYD'], weekdays: [2, 5], cutoffDaysBefore: 1, cutoffTime: '16:00', transitDays: 2, notes: 'Istanbul hub with onward capacity to four Indian gateways.' },
  { id: 'jnb-et-add', origin: 'JNB', carrier: 'ET', via: 'ADD', destinations: ['BOM', 'DEL'], weekdays: [3, 6], cutoffDaysBefore: 2, cutoffTime: '17:00', transitDays: 4, notes: 'Southern Africa via Addis Ababa: minerals samples, wine and general cargo.' },
  { id: 'fra-ek-dxb', origin: 'FRA', carrier: 'EK', via: 'DXB', destinations: ['BOM', 'DEL', 'HYD', 'AMD'], weekdays: [1, 4], cutoffDaysBefore: 1, cutoffTime: '18:00', transitDays: 3, notes: 'Dubai routing with onward capacity to four Indian gateways.' },
  { id: 'lhr-qr-doh', origin: 'LHR', carrier: 'QR', via: 'DOH', destinations: ['BOM', 'DEL', 'MAA', 'BLR', 'HYD'], weekdays: [1, 3, 5], cutoffDaysBefore: 1, cutoffTime: '18:00', transitDays: 3, notes: 'Doha routing from London with daily belly and freighter connections.' },
  { id: 'jfk-ek-dxb', origin: 'JFK', carrier: 'EK', via: 'DXB', destinations: ['MAA', 'BLR', 'CMB'], weekdays: [2, 6], cutoffDaysBefore: 1, cutoffTime: '17:00', transitDays: 3, notes: 'US east-coast cargo via Dubai to south India and Colombo.' },
  { id: 'icn-ke-direct', origin: 'ICN', carrier: 'KE', destinations: ['DEL', 'BLR'], weekdays: [3, 6], cutoffDaysBefore: 1, cutoffTime: '13:00', transitDays: 2, notes: 'Seoul freighter capacity for electronics and auto components.' },
  { id: 'ams-ey-auh', origin: 'AMS', carrier: 'EY', via: 'AUH', destinations: ['BOM', 'MAA', 'AMD'], weekdays: [2, 5], cutoffDaysBefore: 1, cutoffTime: '16:00', transitDays: 3, notes: 'Abu Dhabi routing from the Netherlands with three Indian gateways.' },
  { id: 'bkk-tg-direct', origin: 'BKK', carrier: 'TG', destinations: ['MAA'], weekdays: [1, 3, 5], cutoffDaysBefore: 1, cutoffTime: '15:00', transitDays: 2, notes: 'Bangkok belly capacity for electronics and fresh produce.' },
  { id: 'dxb-ek-direct', origin: 'DXB', carrier: 'EK', destinations: ['BOM', 'DEL', 'MAA', 'BLR', 'HYD', 'AMD', 'CMB'], weekdays: [3, 7], cutoffDaysBefore: 1, cutoffTime: '22:00', transitDays: 1, notes: 'Gulf re-exports and Jebel Ali sea-air connections.' },
];

export const serviceById = (id: string) => SERVICES.find(s => s.id === id)!;

/** Does an inbound board flight carry cargo for this service? */
export function serviceMatches(s: ServiceDef, f: { airline: string; gateway: GatewayCode; otherEnd: string; via?: string }): boolean {
  if (s.carrier !== f.airline || !s.destinations.includes(f.gateway)) return false;
  const hub = s.via ?? s.origin;
  return f.otherEnd === hub || f.via === hub;
}

/* ── consol key scheme ──
 * Every Links consol is identified by a 5-digit key S (0–99999).
 *  MAWB  = canonicalMawb(S): prefix of CONSOL_CARRIERS[S % N], serial7 = T·100000 + S, T = (37S + 11) mod 100
 *  HAWBs = "LNK" + S(5) + house index(2), house index 1..houseCount(S)
 * So any HAWB resolves to exactly one MAWB and the MAWB lists that HAWB back.
 */
export const CONSOL_CARRIERS = [...new Set(SERVICES.map(s => s.carrier))];
const N = CONSOL_CARRIERS.length;

export function canonicalMawb(S: number): string {
  const carrier = AIRLINES[CONSOL_CARRIERS[S % N]];
  const T = (S * 37 + 11) % 100;
  return makeMawb(carrier.prefix, T * 100000 + S);
}

/** Moves a random key onto the residue class of a carrier so canonicalMawb() uses its prefix. */
export function keyForCarrier(S0: number, carrier: string): number {
  const idx = CONSOL_CARRIERS.indexOf(carrier);
  let S = S0 - (S0 % N) + idx;
  if (S > 99999) S -= N;
  return S;
}

export const keyOfMawb = (mawb: string) => Number(mawb.slice(4, 11)) % 100000;
export const isCanonicalMawb = (mawb: string) => canonicalMawb(keyOfMawb(mawb)) === mawb;
export const houseCount = (S: number) => 3 + (S % 8);
export const hawbOf = (S: number, i: number) => `LNK${String(S).padStart(5, '0')}${String(i).padStart(2, '0')}`;

export interface HouseFigures { pieces: number; weightKg: number; volumeM3: number; chargeableKg: number }

export function houseFigures(S: number, i: number): HouseFigures {
  const r = new Rng(`house|${S}|${i}`);
  const pieces = r.int(1, 36);
  const weightKg = Math.round(pieces * r.range(4, 26));
  const volumeM3 = Math.round((weightKg / r.range(110, 260)) * 100) / 100;
  const chargeableKg = Math.max(weightKg, Math.round(volumeM3 * 166.67));
  return { pieces, weightKg, volumeM3, chargeableKg };
}

const totalsCache = new Map<number, HouseFigures>();
export function consolTotals(S: number): HouseFigures {
  let t = totalsCache.get(S);
  if (!t) {
    t = { pieces: 0, weightKg: 0, volumeM3: 0, chargeableKg: 0 };
    for (let i = 1; i <= houseCount(S); i++) {
      const h = houseFigures(S, i);
      t.pieces += h.pieces; t.weightKg += h.weightKg; t.volumeM3 += h.volumeM3; t.chargeableKg += h.chargeableKg;
    }
    t.volumeM3 = Math.round(t.volumeM3 * 100) / 100;
    if (totalsCache.size > 5000) totalsCache.clear();
    totalsCache.set(S, t);
  }
  return t;
}

/* ── public service DTOs ── */

export function toConsolService(s: ServiceDef, now: number): ConsolService {
  const origin = AIRPORTS[s.origin];
  const today = siteToday(now);
  const nextDepartures: ConsolService['nextDepartures'] = [];
  for (let k = 1; k <= 21 && nextDepartures.length < 3; k++) {
    const date = addDays(today, k);
    if (!s.weekdays.includes(isoWeekday(date))) continue;
    const cutMs = zonedWallToMs(addDays(date, -s.cutoffDaysBefore), hhmmToMin(s.cutoffTime), origin.tz);
    nextDepartures.push({ date, cutoffAt: toZonedIso(cutMs, origin.tz), arrives: addDays(date, s.transitDays) });
  }
  const dayWord = s.cutoffDaysBefore === 1 ? 'Day before departure' : `${s.cutoffDaysBefore} days before departure`;
  return {
    id: s.id,
    origin: pubAirport(s.origin),
    destinations: s.destinations,
    carrier: AIRLINES[s.carrier],
    via: s.via ? pubAirport(s.via) : undefined,
    routing: [s.origin, s.via, s.destinations.join(' / ')].filter(Boolean).join(' → '),
    weekdays: s.weekdays,
    weekdayLabel: s.weekdays.map(d => WEEKDAY_SHORT[d - 1]).join(' · '),
    cutoff: { daysBefore: s.cutoffDaysBefore, time: s.cutoffTime, label: `${dayWord}, ${s.cutoffTime} local` },
    transitDays: s.transitDays,
    nextDepartures,
    notes: s.notes,
  };
}
