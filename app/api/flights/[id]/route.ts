import type { NextRequest } from 'next/server';
import { source } from '@/lib/source';
import { guarded, json, jsonError } from '@/lib/http';

/** GET /api/flights/[id] → FlightDetailResponse | 404 */
async function get(_req: NextRequest, ctx: RouteContext<'/api/flights/[id]'>) {
  const { id } = await ctx.params;
  const data = await source.getFlight(decodeURIComponent(id));
  return data ? json(data) : jsonError(404, `Flight ${id} was not found.`, 'not_found');
}

export const GET = guarded(get);
