import { notFound } from 'next/navigation';
import { connection } from 'next/server';
import { source } from '@/lib/source';

/**
 * Resolves the flight before the page streams, so an unknown id answers with a real HTTP 404
 * (a notFound() thrown inside the page, behind loading.tsx, would already be a 200).
 */
export default async function FlightLayout({ children, params }: LayoutProps<'/flights/[id]'>) {
  await connection();
  const { id } = await params;
  let decoded = id;
  try { decoded = decodeURIComponent(id); } catch { /* keep raw */ }
  if (!(await source.getFlight(decoded))) notFound();
  return children;
}
