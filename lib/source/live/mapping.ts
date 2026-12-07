/**
 * Mapping tables and normalisers for ERP air-import jobs (live source). Pure functions, no I/O.
 *
 * ERP quirks handled here:
 * - Origin `fk_ArrivalPort` (labelled "POL" on the air screen) holds internal city codes that are not
 *   always IATA (MN3 / MIL for Milan, P4G / SHA for Shanghai, V0E / VCE for Venice …). Jobs keyed before
 *   ~2021 stored the Indian arrival port there instead; for those the shipment port is the origin.
 * - The destination gateway is the branch (`city.citycode`: MUM, AMD, MAA, DEL …), mapped to its airport.
 * - Flight numbers are free text: "SQ0422", "QR534/31", "CX 695/29", "DMM-RUH SV1165", "0720", "EK9296E".
 */
import type { AirlineRef, Airport } from '../../types';
import { AIRLINE_BY_CODE, airlineForPrefix } from '../../airlines';
import { airportInfo } from '../../gateways';

/* ───────── gateways (branches) ───────── */

/** ERP branch city code → IATA airport of the gateway. Codes not listed are used as-is when they look like IATA. */
export const BRANCH_AIRPORT: Record<string, string> = { MUM: 'BOM', CAL: 'CCU', COC: 'COK', DEL: 'DEL', MAA: 'MAA', BLR: 'BLR', AMD: 'AMD', HYD: 'HYD' };

export function gatewayOf(branch: string | null | undefined): string {
  const b = (branch ?? '').trim().toUpperCase();
  return BRANCH_AIRPORT[b] ?? (/^[A-Z]{3}$/.test(b) ? b : '');
}

/* ───────── origins ───────── */

/**
 * ERP origin city code → IATA airport. Codes that already are the IATA airport (MLA, KUL, WAW, LHR,
 * FRA, SIN …) need no entry. City codes are mapped to the main cargo airport of that city.
 */
export const ORIGIN_IATA: Record<string, string> = {
  MIL: 'MXP', MN3: 'MXP', MN2: 'MXP', SHA: 'PVG', P4G: 'PVG', BJS: 'PEK', V0E: 'VCE', TP1: 'TPE', TW1: 'TPE', TWT: 'TPE',
  C8U: 'CTU', CH2: 'CDG', CD6: 'CDG', PAR: 'CDG', MMA: 'MMX', MIG: 'MUC', STO: 'ARN', LON: 'LHR', TYO: 'NRT', OSA: 'KIX', OSK: 'KIX',
  SEL: 'ICN', NYC: 'JFK', CHI: 'ORD', BUE: 'EZE', ROM: 'FCO', DBX: 'DXB', ADB: 'AUH', COL: 'CMB', CAL: 'CCU', MUM: 'BOM',
  LEI: 'LEJ', F4R: 'FLR', JB1: 'DXB', KN1: 'HKG', HHP: 'HKG', FOT: 'HKG', W76: 'HKG', LI1: 'LIL',
};

const COUNTRY_FIX: Record<string, string> = {
  'U. K.': 'United Kingdom', 'U.K.': 'United Kingdom', UK: 'United Kingdom', 'U. S. A.': 'United States', 'U.S.A.': 'United States', USA: 'United States',
  HONGKONG: 'Hong Kong SAR', 'HONG KONG': 'Hong Kong SAR', KOREA: 'South Korea', 'VIET NAM': 'Vietnam', 'UNITED ARAB EMIRATES': 'United Arab Emirates',
  'CZECH REPUBLIC': 'Czechia', TURKEY: 'Türkiye',
};

const titleCase = (s: string) => s.toLowerCase().replace(/(^|[\s\-/(])(\p{L})/gu, (_, a: string, b: string) => a + b.toUpperCase());

export const countryName = (raw: string | null | undefined) => {
  const v = (raw ?? '').trim().replace(/\s+/g, ' ');
  return v ? COUNTRY_FIX[v.toUpperCase()] ?? titleCase(v) : '';
};

export interface OriginRef extends Airport {
  /** ERP code the origin came from (grouping key; never shown when an IATA mapping exists). */
  key: string;
  /** False when the ERP code could not be mapped to a known airport (shown as the ERP code). */
  mapped: boolean;
}

export const UNKNOWN_ORIGIN: OriginRef = { key: '', iata: '', city: 'Origin not recorded', country: '', mapped: false };

const isIndia = (country: string | null | undefined) => /^\s*india\b/i.test(country ?? '');

/** Origin of a job: POL unless it is an Indian port (old jobs), then the shipment port. */
export function originOf(pol: string | null, polName: string | null, polCountry: string | null, shp: string | null, shpName: string | null, shpCountry: string | null): OriginRef {
  const pick = (code: string | null, name: string | null, country: string | null): OriginRef | null => {
    const c = (code ?? '').trim().toUpperCase();
    if (!c || isIndia(country)) return null;
    const iata = ORIGIN_IATA[c] ?? c;
    const known = airportInfo(iata);
    return {
      key: c,
      iata,
      city: known?.city ?? (name ? titleCase(name.trim()) : c),
      country: known?.country ?? countryName(country),
      mapped: !!known,
    };
  };
  return pick(pol, polName, polCountry) ?? pick(shp, shpName, shpCountry) ?? UNKNOWN_ORIGIN;
}

/* ───────── flight numbers ───────── */

export interface FlightNo {
  /** Airline designator, e.g. "EK". */
  code: string;
  /** Number without leading zeros or suffix letter, e.g. "110". */
  number: string;
  /** "EK110" */
  compact: string;
  /** "EK 110" */
  display: string;
}

/**
 * Normalises a free-text ERP flight number. Takes the LAST designator+number token (so "DMM-RUH SV1165"
 * gives SV1165), drops date suffixes ("/31", "-220326"), leading zeros and a trailing suffix letter.
 * A bare number ("0720") takes the designator of the waybill's airline. Returns null when nothing usable.
 */
export function normaliseFlightNo(raw: string | null | undefined, awbAirline?: AirlineRef): FlightNo | null {
  const v = (raw ?? '').toUpperCase().replace(/\/.*$/, '').replace(/-\d{4,}$/, '').trim();
  if (!v) return null;
  const tokens = [...v.matchAll(/(?<![A-Z0-9])([A-Z][A-Z0-9]|[0-9][A-Z])\s*-?\s*0*(\d{1,4})[A-Z]?(?![0-9])/g)];
  let code: string, num: string;
  if (tokens.length) {
    const t = tokens[tokens.length - 1];
    code = t[1];
    num = t[2];
  } else {
    const m = /^0*(\d{1,4})[A-Z]?$/.exec(v.replace(/\s+/g, ''));
    if (!m || !awbAirline?.code) return null;
    code = awbAirline.code;
    num = m[1];
  }
  if (!num || Number(num) === 0) return null;
  return { code, number: num, compact: `${code}${num}`, display: `${code} ${num}` };
}

/** Airline operating a flight: its designator when known, else the waybill's airline. */
export function flightAirline(fn: FlightNo | null, awbAirline: AirlineRef): AirlineRef {
  if (fn) {
    const byCode = AIRLINE_BY_CODE[fn.code];
    if (byCode) return byCode;
  }
  return awbAirline.code ? awbAirline : fn ? { code: fn.code, name: awbAirline.prefix ? awbAirline.name : fn.code, prefix: awbAirline.prefix } : awbAirline;
}

export { airlineForPrefix };

/* ───────── references ───────── */

/** MAWB as stored → 11 digits ("176-1234 5675" → "17612345675"), or '' when it is not 11 digits. */
export function normMawb(raw: string | null | undefined): string {
  const d = (raw ?? '').replace(/[\s\-/.]/g, '');
  return /^\d{11}$/.test(d) ? d : '';
}

/** House bill normalised for lookup: upper case, no spaces, dashes, slashes or dots. */
export const normHawb = (raw: string | null | undefined) => (raw ?? '').toUpperCase().replace(/[\s\-/.]/g, '');

/** "PPP-SSSSSSSS" */
export const fmtMawb = (d11: string) => `${d11.slice(0, 3)}-${d11.slice(3)}`;

/* ───────── dates ───────── */

/** "YYYY-MM-DD" from the SQL CONVERT(char(10), x, 120) string; null for empty or placeholder (pre-2000) dates. */
export function sqlDate(v: string | null | undefined): string | null {
  const s = (v ?? '').trim();
  return /^\d{4}-\d{2}-\d{2}$/.test(s) && s >= '2000-01-01' ? s : null;
}

/** "dd/mm/yyyy" text (ERP sub-tables) → "YYYY-MM-DD", validated; null otherwise. */
export function dmyDate(v: string | null | undefined): string | null {
  const m = /^\s*(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})/.exec(v ?? '');
  if (!m) return null;
  const d = Number(m[1]), mo = Number(m[2]), y = Number(m[3]);
  const t = new Date(Date.UTC(y, mo - 1, d));
  if (t.getUTCFullYear() !== y || t.getUTCMonth() !== mo - 1 || t.getUTCDate() !== d || y < 2000) return null;
  return t.toISOString().slice(0, 10);
}
