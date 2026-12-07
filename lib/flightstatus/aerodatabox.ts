/**
 * AeroDataBox flight status ("Flight Status (single day)", TIER 2 = 2 units per call).
 *   GET /flights/number/{flightNumber}/{dateLocal}?dateLocalRole=Both&withAircraftImage=false&withLocation=false
 * RapidAPI (default): https://aerodatabox.p.rapidapi.com, headers X-RapidAPI-Key + X-RapidAPI-Host.
 * API.market: AERODATABOX_HOST=prod.api.market → https://prod.api.market/api/v1/aedbx/aerodatabox, header x-api-market-key.
 * 200 = array of flights, 204 = nothing found. Free Basic plan: non-commercial use, attribution required.
 */
import 'server-only';
import type { FlightStatus } from '../types';
import { kindFromModel, localDateOf, utcMs, type StatusProvider, type StatusQuery, type StatusResult } from './types';

interface AdbTime { utc?: string; local?: string }
interface AdbMovement {
  airport?: { iata?: string; icao?: string };
  scheduledTime?: AdbTime; revisedTime?: AdbTime; predictedTime?: AdbTime; runwayTime?: AdbTime;
}
interface AdbFlight {
  number?: string;
  status?: string;
  isCargo?: boolean;
  departure?: AdbMovement;
  arrival?: AdbMovement;
  aircraft?: { model?: string };
}

const STATUS: Record<string, FlightStatus | null> = {
  Unknown: null, Expected: 'Scheduled', CheckIn: 'Scheduled', Boarding: 'Scheduled', GateClosed: 'Scheduled',
  Delayed: 'Delayed', Departed: 'Departed', EnRoute: 'Airborne', Approaching: 'Airborne', Arrived: 'Landed',
  Canceled: 'Cancelled', CanceledUncertain: 'Cancelled', Diverted: 'Diverted',
};
const LEFT = new Set(['Departed', 'EnRoute', 'Approaching', 'Arrived', 'Diverted']);

export function aeroDataBox(apiKey: string, hostEnv?: string): StatusProvider {
  const host = (hostEnv || 'aerodatabox.p.rapidapi.com').replace(/^https?:\/\//, '').replace(/\/+$/, '');
  const apiMarket = /api\.market$/i.test(host);
  const base = apiMarket ? `https://${host}/api/v1/aedbx/aerodatabox` : `https://${host}`;
  const headers: Record<string, string> = apiMarket ? { 'x-api-market-key': apiKey, accept: 'application/json' } : { 'X-RapidAPI-Key': apiKey, 'X-RapidAPI-Host': host, accept: 'application/json' };

  return {
    name: 'AeroDataBox',
    unitsPerCall: 2,
    defaultMonthlyCalls: 190, // free Basic plan: 400 units / month at 2 units per call
    async lookup(q: StatusQuery, signal: AbortSignal): Promise<StatusResult | null> {
      const url = `${base}/flights/number/${encodeURIComponent(q.flightNo)}/${q.date}?dateLocalRole=Both&withAircraftImage=false&withLocation=false`;
      const r = await fetch(url, { headers, signal, cache: 'no-store' });
      if (r.status === 204 || r.status === 404) return null;
      if (!r.ok) throw new Error(`AeroDataBox HTTP ${r.status}`);
      const list = (await r.json().catch(() => null)) as AdbFlight[] | null;
      if (!Array.isArray(list) || !list.length) return null;
      const arrivesHere = list.filter(f => f.arrival?.airport?.iata?.toUpperCase() === q.arrIata);
      const pick =
        arrivesHere.find(f => localDateOf(f.arrival?.scheduledTime?.local) === q.date) ??
        arrivesHere.find(f => q.depDate && localDateOf(f.departure?.scheduledTime?.local) === q.depDate) ??
        (arrivesHere.length === 1 ? arrivesHere[0] : undefined);
      if (!pick) return null;
      const raw = pick.status ?? 'Unknown';
      const dep = pick.departure ?? {}, arr = pick.arrival ?? {};
      return {
        provider: 'AeroDataBox',
        status: raw in STATUS ? STATUS[raw] : null,
        dep: {
          iata: dep.airport?.iata?.toUpperCase(),
          sched: utcMs(dep.scheduledTime?.utc),
          est: utcMs(dep.revisedTime?.utc) ?? utcMs(dep.predictedTime?.utc),
          actual: LEFT.has(raw) ? utcMs(dep.runwayTime?.utc) ?? utcMs(dep.revisedTime?.utc) : undefined,
        },
        arr: {
          iata: arr.airport?.iata?.toUpperCase(),
          sched: utcMs(arr.scheduledTime?.utc),
          est: utcMs(arr.revisedTime?.utc) ?? utcMs(arr.predictedTime?.utc),
          actual: raw === 'Arrived' ? utcMs(arr.runwayTime?.utc) ?? utcMs(arr.revisedTime?.utc) : undefined,
        },
        aircraft: pick.aircraft?.model || undefined,
        kind: kindFromModel(pick.aircraft?.model, pick.isCargo),
      };
    },
  };
}
