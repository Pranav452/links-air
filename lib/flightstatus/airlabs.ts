/**
 * AirLabs schedules (https://airlabs.co/docs/schedules), 1 request per call.
 *   GET https://airlabs.co/api/v9/schedules?flight_iata=EK110&arr_iata=AMD&api_key=…
 * Returns the flight's instances from now to ~10 h ahead (plus recent ones), with *_time / *_time_utc
 * ("YYYY-MM-DD HH:MM") for scheduled, estimated and actual times. Errors: { error: { message, code } }.
 * Free plan: personal / non-commercial use. The key travels in the query string, so URLs are never logged.
 */
import 'server-only';
import type { FlightStatus } from '../types';
import { localDateOf, utcMs, type StatusProvider, type StatusQuery, type StatusResult } from './types';

interface AlRow {
  flight_iata?: string;
  dep_iata?: string; arr_iata?: string;
  dep_time?: string; dep_time_utc?: string; dep_time_ts?: number;
  dep_estimated_utc?: string; dep_estimated_ts?: number; dep_actual_utc?: string; dep_actual_ts?: number;
  arr_time?: string; arr_time_utc?: string; arr_time_ts?: number;
  arr_estimated_utc?: string; arr_estimated_ts?: number; arr_actual_utc?: string; arr_actual_ts?: number;
  arr_delayed?: number | null; dep_delayed?: number | null;
  status?: string;
}

const STATUS: Record<string, FlightStatus> = {
  scheduled: 'Scheduled', active: 'Airborne', 'en-route': 'Airborne', landed: 'Landed', cancelled: 'Cancelled', diverted: 'Diverted', incident: 'Diverted',
};

export function airLabs(apiKey: string): StatusProvider {
  return {
    name: 'AirLabs',
    unitsPerCall: 1,
    defaultMonthlyCalls: 350,
    async lookup(q: StatusQuery, signal: AbortSignal): Promise<StatusResult | null> {
      const sp = new URLSearchParams({ flight_iata: q.flightNo, arr_iata: q.arrIata, api_key: apiKey });
      const r = await fetch(`https://airlabs.co/api/v9/schedules?${sp}`, { signal, cache: 'no-store', headers: { accept: 'application/json' } });
      const body = (await r.json().catch(() => null)) as { response?: AlRow[] | AlRow; error?: { code?: string } } | AlRow[] | null;
      if (!r.ok || (body && !Array.isArray(body) && body.error)) {
        const code = body && !Array.isArray(body) ? body.error?.code : undefined;
        if (code === 'not_found') return null;
        throw new Error(`AirLabs ${code ?? `HTTP ${r.status}`}`);
      }
      const rows: AlRow[] = Array.isArray(body) ? body : Array.isArray(body?.response) ? body.response : body?.response ? [body.response] : [];
      const here = rows.filter(x => (x.arr_iata ?? '').toUpperCase() === q.arrIata && (x.flight_iata ?? '').toUpperCase().replace(/\s+/g, '').replace(/^([A-Z0-9]{2})0+(?=\d)/, '$1') === q.flightNo);
      const pick = here.find(x => localDateOf(x.arr_time) === q.date) ?? here.find(x => q.depDate && localDateOf(x.dep_time) === q.depDate);
      if (!pick) return null;
      const st = (pick.status ?? '').toLowerCase();
      let status: FlightStatus | null = STATUS[st] ?? null;
      if (status === 'Scheduled' && (pick.arr_delayed ?? pick.dep_delayed ?? 0) >= 15) status = 'Delayed';
      return {
        provider: 'AirLabs',
        status,
        dep: {
          iata: pick.dep_iata?.toUpperCase(),
          sched: utcMs(pick.dep_time_ts) ?? utcMs(pick.dep_time_utc),
          est: utcMs(pick.dep_estimated_ts) ?? utcMs(pick.dep_estimated_utc),
          actual: utcMs(pick.dep_actual_ts) ?? utcMs(pick.dep_actual_utc),
        },
        arr: {
          iata: pick.arr_iata?.toUpperCase(),
          sched: utcMs(pick.arr_time_ts) ?? utcMs(pick.arr_time_utc),
          est: utcMs(pick.arr_estimated_ts) ?? utcMs(pick.arr_estimated_utc),
          actual: utcMs(pick.arr_actual_ts) ?? utcMs(pick.arr_actual_utc),
        },
      };
    },
  };
}
