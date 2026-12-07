'use client';
import Link from 'next/link';
import { Suspense } from 'react';
import type { GatewayInfo, OperatorListResponse } from '@/lib/types';
import { pickQuery, useApi, useQueryState } from '@/lib/client';
import { ButtonLink, EmptyState, Notice, Pager, Tabs } from '@/components/ui';
import { OperatorCard, OperatorCardSkeleton } from './OperatorCard';

const KEYS = ['q', 'category', 'gateway', 'page'] as const;
const API = '/api/operators';

function Browser({ initial, initialKey, gateways }: { initial: OperatorListResponse; initialKey: string; gateways: GatewayInfo[] }) {
  const { sp, pathname, hrefWith } = useQueryState();
  const qs = pickQuery(sp, KEYS);
  const key = qs ? `${API}?${qs}` : API;
  const { data, error, isLoading, isValidating } = useApi<OperatorListResponse>(key, { fallbackData: key === initialKey ? initial : undefined });
  const d = data ?? (key === initialKey ? initial : undefined);
  const filtered = !!(sp.get('q') || sp.get('category') || sp.get('gateway'));
  const activeCat = sp.get('category')?.toLowerCase();
  const totalAll = d?.categories.reduce((n, c) => n + c.count, 0) ?? 0;

  return (
    <div>
      <div className="flex flex-col gap-4">
        <div>
          <h2 className="lbl mb-2">Category</h2>
          <ul className="flex flex-wrap gap-2">
            <li>
              <Link href={hrefWith({ category: null })} replace scroll={false} aria-current={!activeCat ? 'true' : undefined}
                className={`inline-flex h-10 items-center gap-2 rounded-xl border px-3.5 text-[14px] font-semibold transition ${!activeCat ? 'border-navy bg-navy text-white' : 'border-line bg-white text-ink hover:border-navy'}`}>
                All<span className={`num rounded-md px-1.5 text-[12px] ${!activeCat ? 'bg-white/20' : 'bg-ice text-mute'}`}>{totalAll}</span>
              </Link>
            </li>
            {d?.categories.map(c => {
              const on = activeCat === c.name.toLowerCase();
              return (
                <li key={c.name}>
                  <Link href={hrefWith({ category: on ? null : c.name })} replace scroll={false} aria-current={on ? 'true' : undefined}
                    className={`inline-flex h-10 items-center gap-2 rounded-xl border px-3.5 text-[14px] font-semibold transition ${on ? 'border-navy bg-navy text-white' : c.count === 0 ? 'border-line bg-white text-mute' : 'border-line bg-white text-ink hover:border-navy'}`}>
                    {c.name}<span className={`num rounded-md px-1.5 text-[12px] ${on ? 'bg-white/20' : 'bg-ice text-mute'}`}>{c.count}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="lbl mb-2">Gateway</h2>
            <Tabs param="gateway" label="Gateway" tabs={[{ value: '', label: 'All' }, ...gateways.map(g => ({ value: g.code, label: g.code }))]} />
          </div>
          <div className="flex items-center gap-3 text-[14px]" aria-live="polite">
            <span className="text-mute"><span className="num text-[16px] font-semibold text-ink">{d?.total ?? '…'}</span> {d?.total === 1 ? 'operator' : 'operators'}{isValidating && d ? <span className="ml-2 text-[12px]">updating…</span> : null}</span>
            {filtered && <Link href={pathname} replace scroll={false} className="font-semibold text-navy hover:text-red">Clear filters</Link>}
          </div>
        </div>
      </div>

      <div className="mt-6">
        {error && !d ? (
          <Notice>We could not load the directory. Please try again in a moment.</Notice>
        ) : !d || (isLoading && !d) ? (
          <Skeletons />
        ) : d.rows.length === 0 ? (
          <EmptyState title="No operators match" body="Try another spelling, a different category or all gateways." action={<ButtonLink href={pathname} variant="outline">Clear filters</ButtonLink>} />
        ) : (
          <>
            <ul className={`grid gap-4 sm:grid-cols-2 lg:grid-cols-4 ${isValidating ? 'opacity-80' : ''} transition-opacity`}>
              {d.rows.map(op => <li key={op.slug} className="min-w-0"><OperatorCard op={op} /></li>)}
            </ul>
            <Pager className="mt-8" page={d.page} pageSize={d.pageSize} total={d.total} apiPath={API} apiKeys={KEYS} />
          </>
        )}
      </div>
    </div>
  );
}

export function Skeletons({ count = 8 }: { count?: number }) {
  return (
    <ul role="status" aria-label="Loading" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {Array.from({ length: count }, (_, i) => <li key={i}><OperatorCardSkeleton /></li>)}
    </ul>
  );
}

export function OperatorsBrowser(props: { initial: OperatorListResponse; initialKey: string; gateways: GatewayInfo[] }) {
  return <Suspense fallback={<Skeletons />}><Browser {...props} /></Suspense>;
}
