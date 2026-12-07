import type { NextRequest } from 'next/server';
import { parseFlightQuery, source } from '@/lib/source';
import { guarded, json } from '@/lib/http';

/** GET /api/flights?dir=arr|dep&gateway=&date=&kind=&airline=&q=&consol=1&status=&upcoming=1&page= → FlightListResponse */
async function get(req: NextRequest) {
  const q = parseFlightQuery(req.nextUrl.searchParams);
  return json(await source.listFlights({ ...q, pageSize: 20 }));
}

export const GET = guarded(get);
