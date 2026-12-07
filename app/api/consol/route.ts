import type { NextRequest } from 'next/server';
import { source } from '@/lib/source';
import { guarded, json } from '@/lib/http';

/** GET /api/consol?origin=BOM → ConsolListResponse */
async function get(req: NextRequest) {
  const origin = req.nextUrl.searchParams.get('origin') ?? undefined;
  return json(await source.listConsol(origin || undefined), { cache: 'long' });
}

export const GET = guarded(get);
