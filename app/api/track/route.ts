import type { NextRequest } from 'next/server';
import { source } from '@/lib/source';
import { guarded, json, jsonError } from '@/lib/http';

/** GET /api/track?ref=<MAWB with or without dash | HAWB> → TrackResponse | 400/404 ApiError */
async function get(req: NextRequest) {
  const ref = req.nextUrl.searchParams.get('ref') ?? '';
  if (!ref.trim()) return jsonError(400, 'Enter an air waybill or house bill number.', 'invalid_format');
  const r = await source.track(ref);
  if (!r.ok) return jsonError(r.status, r.error, r.code);
  const { ok: _ok, ...body } = r;
  return json(body);
}

export const GET = guarded(get);
