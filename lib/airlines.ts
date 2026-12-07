/**
 * Curated airline table: IATA designator, display name and 3-digit air waybill prefix.
 *
 * This is the ONE place an AWB prefix is turned into an airline. The ERP's own list
 * (TBL_EXPT_AIRLINE_LIST) has duplicate and stale rows (e.g. 312 shows "Atyrau Airways" but the
 * waybills are IndiGo), so it is not used. Entries marked "inferred" were matched from the flight
 * numbers recorded on waybills with that prefix; everything else is the published IATA prefix.
 * An unknown prefix simply has no airline (the UI shows "Carrier with AWB prefix 123").
 */
import type { AirlineRef } from './types';

const LIST: readonly (readonly [code: string, name: string, prefix: string])[] = [
  ['QR', 'Qatar Airways', '157'],
  ['EK', 'Emirates', '176'],
  ['EY', 'Etihad Airways', '607'],
  ['TK', 'Turkish Airlines', '235'],
  ['LH', 'Lufthansa Cargo', '020'],
  ['CV', 'Cargolux', '172'],
  ['AI', 'Air India', '098'],
  ['SQ', 'Singapore Airlines', '618'],
  ['CX', 'Cathay Pacific', '160'],
  ['KE', 'Korean Air', '180'],
  ['CZ', 'China Southern Airlines', '784'],
  ['CA', 'Air China', '999'],
  ['CI', 'China Airlines', '297'],
  ['MU', 'China Eastern Airlines', '781'],
  ['TG', 'Thai Airways', '217'],
  ['7L', 'Silk Way West Airlines', '501'],
  ['AF', 'Air France', '057'],
  ['KL', 'KLM Royal Dutch Airlines', '074'],
  ['SV', 'Saudia', '065'],
  ['ET', 'Ethiopian Airlines', '071'],
  ['MS', 'EgyptAir', '077'],
  ['AA', 'American Airlines', '001'],
  ['DL', 'Delta Air Lines', '006'],
  ['LA', 'LATAM Airlines', '045'],
  ['FX', 'FedEx Express', '023'],
  ['QY', 'DHL (European Air Transport Leipzig)', '615'],
  // Carriers seen on Links air imports
  ['MH', 'Malaysia Airlines', '232'],
  ['NH', 'All Nippon Airways', '205'],
  ['BA', 'British Airways', '125'],
  ['6E', 'IndiGo', '312'],
  ['3U', 'Sichuan Airlines', '876'],
  ['WY', 'Oman Air', '910'],
  ['VN', 'Vietnam Airlines', '738'],
  ['J2', 'Azerbaijan Airlines', '771'],
  ['Y8', 'Suparna Airlines', '871'],
  ['UL', 'SriLankan Airlines', '603'],
  ['LX', 'Swiss', '724'],
  ['5X', 'UPS Airlines', '406'],
  ['AZ', 'ITA Airways', '055'],
  ['VS', 'Virgin Atlantic', '932'],
  ['AY', 'Finnair', '105'],
  ['LO', 'LOT Polish Airlines', '080'],
  ['JL', 'Japan Airlines', '131'],
  ['BZ', 'Blue Dart Aviation', '620'],
  ['O3', 'SF Airlines', '921'], // inferred from flight numbers on these waybills
  ['VJ', 'VietJet Air', '978'], // inferred from flight numbers on these waybills
];

/** Designators seen in flight numbers whose cargo travels on another carrier's waybill (no own prefix here). */
const CODE_ONLY: readonly (readonly [code: string, name: string])[] = [
  ['TR', 'Scoot'],
  ['LD', 'Air Hong Kong'],
  ['UO', 'HK Express'],
  ['YG', 'YTO Cargo Airlines'],
];

export const AIRLINE_BY_CODE: Readonly<Record<string, AirlineRef>> = Object.fromEntries([
  ...LIST.map(([code, name, prefix]) => [code, { code, name, prefix }] as const),
  ...CODE_ONLY.map(([code, name]) => [code, { code, name, prefix: '' }] as const),
]);

export const AIRLINE_BY_PREFIX: Readonly<Record<string, AirlineRef>> = Object.fromEntries(LIST.map(([code, name, prefix]) => [prefix, { code, name, prefix }]));

/** Airline for an AWB prefix, or a neutral placeholder (code '') when the prefix is not in the table. */
export function airlineForPrefix(prefix: string): AirlineRef {
  return AIRLINE_BY_PREFIX[prefix] ?? { code: '', name: prefix ? `Carrier with AWB prefix ${prefix}` : 'Carrier not recorded', prefix };
}
