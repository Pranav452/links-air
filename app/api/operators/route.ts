import type { NextRequest } from 'next/server';
import { parseOperatorQuery, source } from '@/lib/source';
import { guarded, json } from '@/lib/http';

/** GET /api/operators?q=&category=&gateway=&page= → OperatorListResponse */
async function get(req: NextRequest) {
  const q = parseOperatorQuery(req.nextUrl.searchParams);
  return json(await source.listOperators({ ...q, pageSize: 20 }), { cache: 'long' });
}

export const GET = guarded(get);
