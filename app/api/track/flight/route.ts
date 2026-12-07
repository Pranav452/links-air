import type { NextRequest } from 'next/server';
import { capabilities, source } from '@/lib/source';
import { guarded, json, jsonError } from '@/lib/http';
import { isDateStr } from '@/lib/time';

/** GET /api/track/flight?no=EK205&date=YYYY-MM-DD → FlightByNumberResponse | 400/404 */
async function get(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const date = sp.get('date');
  if (date && !isDateStr(date)) return jsonError(400, 'Use a date in the form YYYY-MM-DD.', 'bad_request');
  const r = await source.findFlightsByNumber(sp.get('no') ?? '', date ?? undefined);
  if (!r) return jsonError(400, 'Enter a flight number such as EK205 or QR 8155.', 'invalid_format');
  if (!r.flights.length) return jsonError(404, `No flight ${r.no} found ${date ? `on ${date}` : capabilities.mode === 'live' ? 'carrying Links air imports' : 'within three days of today'} at Links gateways.`, 'not_found');
  return json(r);
}

export const GET = guarded(get);
