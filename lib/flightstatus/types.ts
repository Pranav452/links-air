/** Flight-status provider contract (server only). Times are UTC epoch milliseconds. */
import type { FlightKind, FlightStatus } from '../types';

export interface StatusQuery {
  /** Compact flight number, e.g. "EK110". */
  flightNo: string;
  /** Local calendar date of the arrival at `arrIata` ("YYYY-MM-DD"), as known to the ERP. */
  date: string;
  /** Flight (departure) date from the ERP, when it differs from `date`. */
  depDate?: string;
  /** IATA code of the arrival airport (the Links gateway). A result must land here to count as a match. */
  arrIata: string;
}

export interface StatusPoint {
  iata?: string;
  sched?: number;
  est?: number;
  actual?: number;
}

export interface StatusResult {
  /** Display name of the provider, for attribution. */
  provider: string;
  dep: StatusPoint;
  arr: StatusPoint;
  /** Mapped status, or null when the provider does not know. */
  status: FlightStatus | null;
  aircraft?: string;
  kind?: FlightKind;
}

export interface StatusProvider {
  readonly name: string;
  /** Billing units one lookup costs (AeroDataBox flight status = 2, AirLabs = 1). */
  readonly unitsPerCall: number;
  /** Default monthly call cap for the provider's free tier when FLIGHT_STATUS_MAX_CALLS_PER_MONTH is not set. */
  readonly defaultMonthlyCalls: number;
  /** null = no matching flight (cached as a failure). Throws on transport / API errors. */
  lookup(q: StatusQuery, signal: AbortSignal): Promise<StatusResult | null>;
}

/** Parses provider time strings ("2026-12-03 03:15Z", "2026-12-03 03:15", ISO) as UTC; epoch seconds are accepted too. */
export function utcMs(v: unknown): number | undefined {
  if (typeof v === 'number' && Number.isFinite(v)) return v < 1e12 ? v * 1000 : v;
  if (typeof v !== 'string' || !v.trim()) return undefined;
  let s = v.trim().replace(' ', 'T');
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(s)) s += ':00';
  if (!/(Z|[+-]\d{2}:?\d{2})$/.test(s)) s += 'Z';
  const ms = Date.parse(s);
  return Number.isFinite(ms) ? ms : undefined;
}

/** "YYYY-MM-DD" prefix of a provider local time string. */
export const localDateOf = (v: unknown) => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}/.test(v) ? v.slice(0, 10) : undefined);

/** Freighter when the provider says cargo or the model is a freighter variant ("777F", "747-8F", "A330-200F", "Freighter"). */
export function kindFromModel(model: string | undefined, isCargo?: boolean): FlightKind | undefined {
  if (isCargo) return 'freighter';
  if (!model) return undefined;
  return /freighter|\d(?:-\d+)?F\b|\bF$/i.test(model) ? 'freighter' : 'belly';
}
