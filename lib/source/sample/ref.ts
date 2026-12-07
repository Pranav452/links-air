/**
 * Reference data for the SAMPLE generator.
 * Airlines are real, with their real IATA designator and AWB prefix. Schedules, flight
 * numbers, times and loads built from this file are fictional. Handlers are fictional.
 */
import type { Airport, AirlineRef, FlightKind, GatewayCode, Region } from '../../types';
import { airportInfo } from '../../gateways';
import { AIRLINE_BY_CODE } from '../../airlines';

export interface AirportDef extends Airport { tz: string; lat: number; lon: number; region: Region }

/** City and country come from the shared display table (lib/gateways); this adds time zone, position and region. */
const A = (iata: string, region: Region, tz: string, lat: number, lon: number): AirportDef => {
  const i = airportInfo(iata);
  if (!i) throw new Error(`sample airport ${iata} missing from lib/gateways`);
  return { iata, city: i.city, country: i.country, region, tz, lat, lon };
};

export const AIRPORTS: Record<string, AirportDef> = Object.fromEntries(
  [
    // Sample destinations (Links gateways)
    A('BOM', 'India', 'Asia/Kolkata', 19.09, 72.87),
    A('DEL', 'India', 'Asia/Kolkata', 28.56, 77.1),
    A('MAA', 'India', 'Asia/Kolkata', 12.99, 80.17),
    A('BLR', 'India', 'Asia/Kolkata', 13.2, 77.71),
    A('HYD', 'India', 'Asia/Kolkata', 17.24, 78.43),
    A('AMD', 'India', 'Asia/Kolkata', 23.07, 72.63),
    A('CMB', 'Asia', 'Asia/Colombo', 7.18, 79.88),
    // Origins and hubs
    A('DXB', 'Middle East', 'Asia/Dubai', 25.25, 55.36),
    A('DOH', 'Middle East', 'Asia/Qatar', 25.27, 51.61),
    A('AUH', 'Middle East', 'Asia/Dubai', 24.43, 54.65),
    A('IST', 'Middle East', 'Europe/Istanbul', 41.26, 28.74),
    A('RUH', 'Middle East', 'Asia/Riyadh', 24.96, 46.7),
    A('GYD', 'Middle East', 'Asia/Baku', 40.47, 50.05),
    A('PVG', 'Asia', 'Asia/Shanghai', 31.14, 121.81),
    A('HKG', 'Asia', 'Asia/Hong_Kong', 22.31, 113.92),
    A('SIN', 'Asia', 'Asia/Singapore', 1.36, 103.99),
    A('ICN', 'Asia', 'Asia/Seoul', 37.46, 126.44),
    A('NRT', 'Asia', 'Asia/Tokyo', 35.77, 140.39),
    A('CAN', 'Asia', 'Asia/Shanghai', 23.39, 113.3),
    A('TPE', 'Asia', 'Asia/Taipei', 25.08, 121.23),
    A('BKK', 'Asia', 'Asia/Bangkok', 13.69, 100.75),
    A('JFK', 'Americas', 'America/New_York', 40.64, -73.78),
    A('ORD', 'Americas', 'America/Chicago', 41.97, -87.91),
    A('ATL', 'Americas', 'America/New_York', 33.64, -84.43),
    A('MIA', 'Americas', 'America/New_York', 25.8, -80.29),
    A('GRU', 'Americas', 'America/Sao_Paulo', -23.43, -46.47),
    A('JNB', 'Africa', 'Africa/Johannesburg', -26.14, 28.24),
    A('NBO', 'Africa', 'Africa/Nairobi', -1.32, 36.93),
    A('ADD', 'Africa', 'Africa/Addis_Ababa', 8.98, 38.8),
    A('CAI', 'Africa', 'Africa/Cairo', 30.12, 31.41),
    A('FRA', 'Europe', 'Europe/Berlin', 50.04, 8.56),
    A('CDG', 'Europe', 'Europe/Paris', 49.01, 2.55),
    A('AMS', 'Europe', 'Europe/Amsterdam', 52.31, 4.76),
    A('LHR', 'Europe', 'Europe/London', 51.47, -0.45),
    A('LUX', 'Europe', 'Europe/Luxembourg', 49.63, 6.21),
    A('LEJ', 'Europe', 'Europe/Berlin', 51.42, 12.24),
  ].map(a => [a.iata, a]),
);

/** Public projection of an airport (no tz/coords). */
export const pubAirport = (iata: string): Airport => {
  const a = AIRPORTS[iata];
  return { iata: a.iata, city: a.city, country: a.country };
};

/** Great-circle block time estimate in minutes (cruise ~780 km/h + 25 min taxi/climb). */
export function blockMin(from: string, to: string): number {
  const a = AIRPORTS[from], b = AIRPORTS[to];
  const r = Math.PI / 180;
  const h = Math.sin(((b.lat - a.lat) * r) / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(((b.lon - a.lon) * r) / 2) ** 2;
  const km = 2 * 6371 * Math.asin(Math.sqrt(h));
  return Math.round((km / 780) * 60 + 25);
}

/**
 * Real airlines with real IATA codes and AWB prefixes, taken from the shared curated table (lib/airlines).
 * QY (European Air Transport Leipzig, DHL) is used for DHL with prefix 615; 3S (AeroLogic) was
 * dropped because its AWB prefix could not be confirmed.
 */
const SAMPLE_AIRLINE_CODES = ['QR', 'EK', 'EY', 'TK', 'LH', 'CV', 'AI', 'SQ', 'CX', 'KE', 'CZ', 'CA', 'CI', 'MU', 'TG', '7L', 'AF', 'KL', 'SV', 'ET', 'MS', 'AA', 'DL', 'LA', 'FX', 'QY'] as const;
export const AIRLINES: Record<string, AirlineRef> = Object.fromEntries(SAMPLE_AIRLINE_CODES.map(c => [c, AIRLINE_BY_CODE[c]]));

export const AIRLINE_BY_PREFIX: Record<string, AirlineRef> = Object.fromEntries(Object.values(AIRLINES).map(a => [a.prefix, a]));

/** Hub airports where feeder legs from India / Asia connect. */
export const HUB_OF: Record<string, string> = { QR: 'DOH', EK: 'DXB', EY: 'AUH', TK: 'IST', SV: 'RUH', ET: 'ADD', '7L': 'GYD', MS: 'CAI' };

/** Fictional ground handlers per gateway. Also listed in the operators directory. */
export const HANDLERS: Record<GatewayCode, string[]> = {
  BOM: ['Konkan Cargo Services', 'Sahar Air Handling', 'Deccan Freight Terminal'],
  DEL: ['Yamuna Cargo Handling', 'Aravalli Air Services', 'Metro Freight Terminal'],
  MAA: ['Coromandel Cargo Handling', 'Marina Air Services'],
  BLR: ['Nandi Cargo Terminal', 'Garden City Air Handling'],
  HYD: ['Charminar Cargo Handling', 'Deccan Air Services'],
  AMD: ['Sabarmati Cargo Services'],
  DXB: ['Creek Cargo Handling', 'Jebel Air Services'],
  CMB: ['Lanka Cargo Handling'],
};
/** Handler pool for a gateway the table does not know (keeps the generator total). */
export const handlersOf = (gw: GatewayCode): string[] => HANDLERS[gw] ?? ['Gateway Cargo Handling'];

/** Typical cargo capacity in kg (freighters: payload; passenger types: belly cargo). */
export const AIRCRAFT_CAP: Record<string, number> = {
  'B777F': 102000, 'B747-8F': 134000, 'B747-400F': 113000, 'A330-200F': 65000, 'A330-300P2F': 61000, 'B767-300F': 52000, 'B757-200F': 32000,
  'B777-300ER': 20000, 'A380-800': 15000, 'B787-9': 14000, 'B787-8': 11000, 'B787-10': 15000, 'A350-900': 15000, 'A330-900': 12000,
  'A330-200': 11000, 'A330-300': 13000, 'B777-200ER': 16000, 'B767-300ER': 10000, 'B767-400ER': 11000, 'A321neo': 2500, 'B737 MAX 9': 2000,
  'A320neo': 1500, 'A320': 1400, 'A319': 1100, 'B737-800': 1600,
};

/**
 * Weekly template of inbound routes into the sample gateways (fictional schedule).
 * [airline, gateway, origin, via|'', kind, aircraft, days ('D' = daily, else ISO weekday digits), arrival HH:mm (site time zone)]
 * Every inbound route gets a matching outbound rotation generated from it.
 */
export type RouteRow = readonly [string, GatewayCode, string, string, FlightKind, string, string, string];

export const ROUTES: RouteRow[] = [
  // ── BOM ──
  ['EK', 'BOM', 'DXB', '', 'freighter', 'B777F', 'D', '03:20'],
  ['EK', 'BOM', 'DXB', '', 'belly', 'B777-300ER', 'D', '09:40'],
  ['EK', 'BOM', 'DXB', '', 'belly', 'A380-800', 'D', '21:05'],
  ['QR', 'BOM', 'DOH', '', 'freighter', 'B777F', 'D', '04:10'],
  ['QR', 'BOM', 'DOH', '', 'belly', 'B787-9', 'D', '11:25'],
  ['EY', 'BOM', 'AUH', '', 'belly', 'B787-10', 'D', '08:50'],
  ['TK', 'BOM', 'IST', '', 'belly', 'A330-300', 'D', '05:30'],
  ['TK', 'BOM', 'IST', '', 'freighter', 'A330-200F', '135', '14:40'],
  ['LH', 'BOM', 'FRA', '', 'freighter', 'B777F', '246', '02:45'],
  ['AI', 'BOM', 'LHR', '', 'belly', 'B787-8', '1357', '07:20'],
  ['CX', 'BOM', 'HKG', '', 'freighter', 'B747-8F', '136', '06:30'],
  ['SQ', 'BOM', 'SIN', '', 'belly', 'A350-900', 'D', '00:40'],
  ['CV', 'BOM', 'LUX', '', 'freighter', 'B747-8F', '25', '05:05'],
  ['KL', 'BOM', 'AMS', '', 'belly', 'B787-9', '1357', '06:00'],
  ['AF', 'BOM', 'CDG', '', 'belly', 'B777-200ER', '246', '10:15'],
  ['ET', 'BOM', 'ADD', '', 'belly', 'B787-8', 'D', '13:55'],
  ['CA', 'BOM', 'PVG', '', 'freighter', 'B777F', '147', '12:10'],
  ['FX', 'BOM', 'CDG', '', 'freighter', 'B767-300F', '12345', '04:50'],
  ['EK', 'BOM', 'JFK', 'DXB', 'freighter', 'B777F', '37', '23:10'],
  // ── DEL ──
  ['EK', 'DEL', 'DXB', '', 'freighter', 'B777F', 'D', '02:50'],
  ['EK', 'DEL', 'DXB', '', 'belly', 'B777-300ER', 'D', '08:30'],
  ['QR', 'DEL', 'DOH', '', 'freighter', 'B777F', '1357', '05:40'],
  ['QR', 'DEL', 'DOH', '', 'belly', 'B787-8', 'D', '10:55'],
  ['EY', 'DEL', 'AUH', '', 'belly', 'B787-9', 'D', '09:10'],
  ['TK', 'DEL', 'IST', '', 'freighter', 'A330-200F', '246', '06:15'],
  ['TK', 'DEL', 'IST', '', 'belly', 'A330-300', 'D', '12:20'],
  ['LH', 'DEL', 'FRA', '', 'freighter', 'B777F', '135', '03:35'],
  ['AI', 'DEL', 'LHR', '', 'belly', 'B787-8', 'D', '10:40'],
  ['AI', 'DEL', 'JFK', '', 'belly', 'B777-300ER', '1357', '13:30'],
  ['CV', 'DEL', 'LUX', '', 'freighter', 'B747-8F', '36', '05:40'],
  ['CX', 'DEL', 'HKG', '', 'freighter', 'B747-8F', '25', '07:10'],
  ['SQ', 'DEL', 'SIN', '', 'belly', 'A350-900', 'D', '01:15'],
  ['KE', 'DEL', 'ICN', '', 'freighter', 'B777F', '47', '20:30'],
  ['CA', 'DEL', 'PVG', '', 'freighter', 'B777F', '147', '09:20'],
  ['MU', 'DEL', 'PVG', '', 'belly', 'A350-900', '246', '11:05'],
  ['7L', 'DEL', 'GYD', '', 'freighter', 'B747-400F', '1246', '04:30'],
  ['ET', 'DEL', 'ADD', '', 'belly', 'B787-8', '1357', '12:40'],
  ['SV', 'DEL', 'RUH', '', 'freighter', 'B777F', '25', '22:10'],
  ['KL', 'DEL', 'AMS', '', 'belly', 'B787-9', 'D', '14:05'],
  ['AF', 'DEL', 'CDG', '', 'belly', 'B777-200ER', 'D', '11:30'],
  ['DL', 'DEL', 'ATL', '', 'belly', 'A330-900', '246', '17:45'],
  ['ET', 'DEL', 'JNB', 'ADD', 'belly', 'B787-8', '4', '09:35'],
  ['CI', 'DEL', 'TPE', '', 'freighter', 'B747-400F', '35', '06:10'],
  // ── MAA ──
  ['EK', 'MAA', 'DXB', '', 'belly', 'B777-300ER', 'D', '04:20'],
  ['QR', 'MAA', 'DOH', '', 'belly', 'B787-8', 'D', '03:50'],
  ['EY', 'MAA', 'AUH', '', 'freighter', 'B777F', '36', '21:20'],
  ['SQ', 'MAA', 'SIN', '', 'belly', 'A350-900', 'D', '12:05'],
  ['CV', 'MAA', 'LUX', '', 'freighter', 'B747-8F', '47', '06:25'],
  ['TG', 'MAA', 'BKK', '', 'belly', 'B777-300ER', '1357', '19:40'],
  ['EK', 'MAA', 'JFK', 'DXB', 'belly', 'B777-300ER', '246', '08:10'],
  // ── BLR ──
  ['QR', 'BLR', 'DOH', '', 'freighter', 'B777F', '147', '23:15'],
  ['QR', 'BLR', 'DOH', '', 'belly', 'B787-8', 'D', '02:30'],
  ['EK', 'BLR', 'DXB', '', 'belly', 'B777-300ER', 'D', '03:10'],
  ['EY', 'BLR', 'AUH', '', 'belly', 'B787-9', 'D', '22:15'],
  ['TK', 'BLR', 'IST', '', 'belly', 'A330-300', '246', '04:50'],
  ['SQ', 'BLR', 'SIN', '', 'belly', 'A350-900', 'D', '23:30'],
  ['LH', 'BLR', 'FRA', '', 'freighter', 'B777F', '1346', '05:10'],
  ['AI', 'BLR', 'LHR', '', 'belly', 'B787-8', '1357', '14:05'],
  ['KE', 'BLR', 'ICN', '', 'freighter', 'B777F', '36', '21:50'],
  ['CV', 'BLR', 'LUX', '', 'freighter', 'B747-8F', '14', '07:00'],
  ['QR', 'BLR', 'LHR', 'DOH', 'belly', 'B777-300ER', '25', '15:40'],
  // ── HYD ──
  ['EK', 'HYD', 'DXB', '', 'belly', 'B777-300ER', 'D', '03:45'],
  ['EK', 'HYD', 'FRA', 'DXB', 'freighter', 'B777F', '26', '22:30'],
  ['QR', 'HYD', 'DOH', '', 'belly', 'B787-8', 'D', '02:55'],
  ['TK', 'HYD', 'IST', '', 'belly', 'A330-300', '1357', '04:35'],
  ['EY', 'HYD', 'AUH', '', 'belly', 'B787-9', '246', '23:05'],
  // ── AMD ──
  ['EK', 'AMD', 'DXB', '', 'belly', 'B777-300ER', '1357', '03:25'],
  ['QR', 'AMD', 'DOH', '', 'belly', 'B787-8', '246', '04:05'],
  ['EY', 'AMD', 'AUH', '', 'belly', 'B787-9', '357', '02:40'],
  ['TK', 'AMD', 'FRA', 'IST', 'freighter', 'B777F', '5', '02:10'],
  // ── DXB ──
  ['LH', 'DXB', 'FRA', '', 'freighter', 'B777F', '1357', '06:05'],
  ['CX', 'DXB', 'HKG', '', 'freighter', 'B747-8F', '25', '04:20'],
  ['CV', 'DXB', 'LUX', '', 'freighter', 'B747-8F', '136', '02:55'],
  ['KL', 'DXB', 'AMS', '', 'belly', 'B787-9', 'D', '12:25'],
  ['AF', 'DXB', 'CDG', '', 'belly', 'B777-200ER', 'D', '13:40'],
  ['ET', 'DXB', 'ADD', '', 'belly', 'B787-8', '1357', '10:00'],
  ['TK', 'DXB', 'IST', '', 'freighter', 'A330-200F', '246', '03:30'],
  ['TK', 'DXB', 'IST', '', 'belly', 'A330-300', 'D', '08:05'],
  ['SQ', 'DXB', 'SIN', '', 'belly', 'A350-900', 'D', '06:20'],
  ['CA', 'DXB', 'PVG', '', 'freighter', 'B777F', '36', '14:30'],
  ['MS', 'DXB', 'CAI', '', 'belly', 'B737-800', 'D', '12:15'],
  ['7L', 'DXB', 'GYD', '', 'freighter', 'B747-400F', '1246', '05:05'],
  ['QY', 'DXB', 'LEJ', '', 'freighter', 'A330-300P2F', '12345', '04:15'],
  ['LA', 'DXB', 'GRU', 'JNB', 'freighter', 'B767-300F', '26', '13:15'],
  // ── CMB ──
  ['EK', 'CMB', 'DXB', '', 'belly', 'B777-300ER', 'D', '12:35'],
  ['QR', 'CMB', 'DOH', '', 'belly', 'B787-8', 'D', '13:20'],
  ['SQ', 'CMB', 'SIN', '', 'belly', 'A350-900', 'D', '11:05'],
  ['TK', 'CMB', 'IST', '', 'belly', 'A330-300', '2467', '15:50'],
  ['EY', 'CMB', 'AUH', '', 'belly', 'B787-9', '1357', '16:20'],
];

/** Onward destinations some freighters fly to after the gateway (otherwise they return to origin / hub). */
export const ONWARD: Record<string, string[]> = {
  CV: ['ORD', 'JFK', 'ATL'],
  CX: ['ORD', 'JFK'],
  KE: ['ATL', 'ORD'],
  CZ: ['ORD'],
  CA: ['JFK'],
  '7L': ['ORD'],
  ET: ['ATL', 'ORD'],
  LA: ['MIA'],
};

/* ── fictional names for shipments ── */
export const IN_SHIPPER_A = ['Kaveri', 'Sahyadri', 'Narmada', 'Aravalli', 'Godavari', 'Nilgiri', 'Konkan', 'Malabar', 'Deccan', 'Vindhya', 'Tapti', 'Sabarmati'];
export const IN_SHIPPER_B = ['Textiles', 'Auto Components', 'Pharma Exports', 'Engineering Works', 'Leathercraft', 'Handlooms', 'Precision Castings', 'Spice Traders', 'Electricals', 'Jewels', 'Polymers', 'Instruments'];
export const CN_SHIPPER_A = ['Lianhua', 'Jinxing', 'Haiyuan', 'Baosheng', 'Ruifeng', 'Hengda', 'Mingyue', 'Tianrui'];
export const CN_SHIPPER_B = ['Electronics Co.', 'Optics Ltd', 'Precision Parts Co.', 'Garment Co.', 'Lighting Ltd', 'Medical Devices Co.', 'Hardware Ltd'];
export const GEN_SHIPPER_A = ['Crescent', 'Meridian', 'Harbourline', 'Silverleaf', 'Northgate', 'Bluepeak', 'Oasis', 'Atlas Ridge'];
export const GEN_SHIPPER_B = ['Trading LLC', 'Industries', 'Supply Co.', 'Exports', 'Manufacturing', 'Global'];
export const CONSIGNEE_A = ['Sundaram', 'Bharat', 'Ganga', 'Himalaya', 'Lakshmi', 'Navratna', 'Surya', 'Trident', 'Orient', 'Prime', 'Ashoka', 'Kohinoor', 'Zenith', 'Mahalaxmi'];
export const CONSIGNEE_B = ['Retail Pvt Ltd', 'Industries Ltd', 'Electronics Pvt Ltd', 'Pharma Ltd', 'Auto Spares Pvt Ltd', 'Imports LLP', 'Machinery Pvt Ltd', 'Lifestyle Pvt Ltd', 'Components Pvt Ltd', 'Trading Co.', 'Distributors Pvt Ltd', 'Healthcare Ltd'];

/** Delivery cities around each sample gateway; unknown gateways fall back to the airport's own city. */
export const DELIVERY_CITIES: Record<GatewayCode, string[]> = {
  BOM: ['Mumbai', 'Thane', 'Navi Mumbai', 'Pune', 'Nashik', 'Bhiwandi', 'Vasai'],
  DEL: ['Delhi', 'Gurugram', 'Noida', 'Faridabad', 'Ghaziabad', 'Sonipat'],
  MAA: ['Chennai', 'Sriperumbudur', 'Hosur', 'Coimbatore', 'Vellore', 'Tiruppur'],
  BLR: ['Bengaluru', 'Hosur', 'Mysuru', 'Tumakuru', 'Hosakote', 'Electronic City'],
  HYD: ['Hyderabad', 'Secunderabad', 'Medchal', 'Sangareddy', 'Shamshabad', 'Warangal'],
  AMD: ['Ahmedabad', 'Gandhinagar', 'Sanand', 'Vadodara', 'Rajkot', 'Surat'],
  DXB: ['Dubai', 'Sharjah', 'Jebel Ali', 'Ajman', 'Al Quoz'],
  CMB: ['Colombo', 'Negombo', 'Gampaha', 'Kelaniya'],
};

export const COMMODITIES: Record<'India' | 'China' | 'Other', string[]> = {
  India: ['Garments', 'Pharmaceuticals', 'Auto parts', 'Leather goods', 'Engineering spares', 'Handicrafts', 'Gems and jewellery', 'Home textiles', 'Spices', 'Surgical instruments'],
  China: ['Electronics', 'Mobile accessories', 'LED lighting', 'Machine parts', 'Garments', 'Medical devices', 'Optical components', 'Small appliances'],
  Other: ['General cargo', 'Machine spares', 'Perfumes and cosmetics', 'Spare parts', 'Printed matter', 'Samples'],
};
