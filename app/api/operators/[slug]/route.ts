import type { NextRequest } from 'next/server';
import { source } from '@/lib/source';
import { guarded, json, jsonError } from '@/lib/http';

/** GET /api/operators/[slug] → OperatorDetailResponse | 404 */
async function get(_req: NextRequest, ctx: RouteContext<'/api/operators/[slug]'>) {
  const { slug } = await ctx.params;
  const operator = await source.getOperator(slug);
  return operator ? json({ operator }, { cache: 'long' }) : jsonError(404, 'Operator not found.', 'not_found');
}

export const GET = guarded(get);
