'use client';
/** "Recently tracked" list in localStorage. Every access is guarded: the page works without storage. */
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Icon } from '@/components/icons';

const KEY = 'links-air-import.recent-track';
const MAX = 8;

export interface RecentItem { ref: string; kind: 'mawb' | 'hawb' | 'flight'; at: number; note?: string }

function read(): RecentItem[] {
  try {
    const v = JSON.parse(window.localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(v) ? v.filter((x): x is RecentItem => x && typeof x.ref === 'string' && typeof x.kind === 'string').slice(0, MAX) : [];
  } catch { return []; }
}
function write(items: RecentItem[]) {
  try { window.localStorage.setItem(KEY, JSON.stringify(items.slice(0, MAX))); } catch { /* storage unavailable */ }
}

export const hrefFor = (i: Pick<RecentItem, 'ref' | 'kind'>) => (i.kind === 'flight' ? `/track/flight/${i.ref}` : `/track/${i.ref}`);

/** Invisible: records a successful lookup. */
export function SaveRecent({ item }: { item: Omit<RecentItem, 'at'> }) {
  const { ref, kind, note } = item;
  useEffect(() => {
    const next: RecentItem = { ref, kind, note, at: Date.now() };
    write([next, ...read().filter(x => !(x.ref === ref && x.kind === kind))]);
  }, [ref, kind, note]);
  return null;
}

export function RecentList() {
  const [items, setItems] = useState<RecentItem[] | null>(null);
  useEffect(() => { setItems(read()); }, []);
  const clear = () => { write([]); setItems([]); };

  if (items === null) {
    return <div aria-hidden className="h-[92px] rounded-2xl border border-line bg-white" />;
  }
  if (!items.length) {
    return (
      <div className="rounded-2xl border border-dashed border-pale bg-white px-5 py-6 text-[14px] text-mute">
        Numbers you track on this device will appear here, so you can come back to them in one click.
      </div>
    );
  }
  return (
    <div className="rounded-2xl border border-line bg-white p-4 shadow-[0_4px_18px_rgba(22,28,70,.06)] sm:p-5">
      <ul className="grid gap-2 sm:grid-cols-2">
        {items.map(i => (
          <li key={`${i.kind}-${i.ref}`}>
            <Link href={hrefFor(i)} className="group flex items-center gap-3 rounded-xl border border-line px-3.5 py-2.5 transition hover:border-navy">
              <Icon name={i.kind === 'flight' ? 'plane' : 'box'} size={18} className="shrink-0 text-peri" />
              <span className="min-w-0 flex-1">
                <span className="num block truncate text-[17px] font-semibold tracking-[.03em] text-ink">{i.ref}</span>
                <span className="block truncate text-[12px] text-mute">{i.note ?? (i.kind === 'flight' ? 'Flight' : i.kind === 'hawb' ? 'House bill' : 'Air waybill')}</span>
              </span>
              <Icon name="arrowRight" size={16} className="text-pale transition group-hover:translate-x-0.5 group-hover:text-red" />
            </Link>
          </li>
        ))}
      </ul>
      <button type="button" onClick={clear} className="mt-3 text-[13px] font-semibold text-mute hover:text-red">Clear history</button>
    </div>
  );
}
