import { connection } from 'next/server';
import { source } from '@/lib/source';
import { guarded, json } from '@/lib/http';

/** GET /api/stats → Stats (home KPIs). */
async function get() {
  await connection(); // time-dependent: never prerender at build
  return json(await source.getStats());
}

export const GET = guarded(get);
