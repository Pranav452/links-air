'use client';
/**
 * The /flights board: URL-synced filters + SWR data. Server renders the first page (seeded through
 * `fallback`), then this component takes over. Filters write the URL with history.replaceState and
 * fetch /api/flights (server-side filtering and 20-row pages); previous rows stay visible while loading.
 */
import { SWRConfig } from 'swr';
import { Suspense, useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import type { FlightListResponse, GatewayInfo } from '@/lib/types';
import { siteTzLabel } from '@/lib/site';
import { isDateStr } from '@/lib/time';
import { fmtDate, fmtNum, fmtTime } from '@/lib/format';
import { prefetchApi, useApi } from '@/lib/client';
import { EmptyState, Notice } from '@/components/ui';
import { useCapabilities } from '@/components/SiteConfig';
import { Icon } from '@/components/icons';
import { CLEARABLE, boardQuery, flightKey } from './key';
import { useBoardUrl } from './url';
import { DirTabs } from './DirTabs';
import { FlightList } from './FlightList';
import { BoardSkeleton } from './Skeletons';

const REFRESH_MS = 60_000;

/* ───────── small controls ───────── */

function Chip({ on, onClick, children, count, className = '' }: { on: boolean; onClick: () => void; children: ReactNode; count?: number; className?: string }) {
  return (
    <button type="button" aria-pressed={on} onClick={onClick}
      className={`inline-flex h-9 items-center gap-1.5 whitespace-nowrap border px-3 text-[14px] font-semibold transition ${on ? 'border-navy bg-navy text-white' : 'border-line bg-white text-ink hover:border-navy'} ${className}`}>
      {children}
      {count != null && <span className={`num rounded px-1.5 text-[12px] ${on ? 'bg-white/20' : 'bg-ice text-mute'}`}>{count}</span>}
    </button>
  );
}

function Group({ label, children, className = '' }: { label: string; children: ReactNode; className?: string }) {
  return (
    <div role="group" aria-label={label} className={`min-w-0 ${className}`}>
      <div className="lbl mb-1">{label}</div>
      {children}
    </div>
  );
}

const fieldCls = 'h-[52px] w-full min-w-0 appearance-none border border-pale bg-white px-4 font-sans text-[16px] text-ink outline-none transition placeholder:text-mute focus:border-ink';

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="flex min-w-0 flex-col gap-2">
      <span className="font-sans text-[14px] font-semibold text-ink">{label}</span>
      {children}
    </label>
  );
}

function SelectField({ label, value, onChange, children }: { label: string; value: string; onChange: (v: string) => void; children: ReactNode }) {
  return (
    <Field label={label}>
      <span className="relative block">
        <select value={value} onChange={e => onChange(e.target.value)} className={`${fieldCls} cursor-pointer pr-10 ${value ? '' : 'text-mute'}`}>{children}</select>
        <Icon name="chevronDown" size={18} className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-ink" />
      </span>
    </Field>
  );
}

function Pager({ page, pages, total, pageSize, onGo, onWarm }: { page: number; pages: number; total: number; pageSize: number; onGo: (n: number) => void; onWarm: (n: number) => void }) {
  if (pages <= 1) return <p className="text-[13px] text-mute">{total} {total === 1 ? 'flight' : 'flights'}</p>;
  const list: (number | '…')[] = [];
  if (pages <= 7) for (let i = 1; i <= pages; i++) list.push(i);
  else {
    list.push(1);
    const from = Math.max(2, page - 1), to = Math.min(pages - 1, page + 1);
    if (from > 2) list.push('…');
    for (let i = from; i <= to; i++) list.push(i);
    if (to < pages - 1) list.push('…');
    list.push(pages);
  }
  const btn = 'inline-flex h-9 min-w-9 items-center justify-center px-2.5 text-[14px] font-semibold transition';
  const off = `${btn} border border-line bg-ice text-pale`;
  const nav = (n: number, label: string, icon: 'chevronLeft' | 'chevronRight') => (
    <button type="button" aria-label={label} onClick={() => onGo(n)} onMouseEnter={() => onWarm(n)} onFocus={() => onWarm(n)} className={`${btn} border border-line bg-white text-ink hover:border-navy`}><Icon name={icon} size={16} /></button>
  );
  return (
    <nav aria-label="Pagination" className="flex flex-col items-center justify-between gap-3 sm:flex-row">
      <p className="text-[13px] text-mute"><span className="num text-ink">{(page - 1) * pageSize + 1}–{Math.min(total, page * pageSize)}</span> of <span className="num text-ink">{total}</span> flights</p>
      <div className="flex flex-wrap items-center justify-center gap-1">
        {page > 1 ? nav(page - 1, 'Previous page', 'chevronLeft') : <span className={off} aria-hidden><Icon name="chevronLeft" size={16} /></span>}
        {list.map((n, i) => n === '…' ? <span key={`e${i}`} className="px-1 text-mute">…</span> : (
          <button key={n} type="button" aria-current={n === page ? 'page' : undefined} onClick={() => onGo(n)} onMouseEnter={() => onWarm(n)} onFocus={() => onWarm(n)}
            className={`${btn} num ${n === page ? 'bg-navy text-white' : 'border border-line bg-white text-ink hover:border-navy'}`}>{n}</button>
        ))}
        {page < pages ? nav(page + 1, 'Next page', 'chevronRight') : <span className={off} aria-hidden><Icon name="chevronRight" size={16} /></span>}
      </div>
    </nav>
  );
}

const KINDS = [{ v: '', label: 'All' }, { v: 'freighter', label: 'Cargo only (freighter)' }, { v: 'belly', label: 'Cargo + Passengers (belly)' }];

/* ───────── board ───────── */

function Board({ fallback, today, gateways }: { fallback: Record<string, FlightListResponse>; today: string; gateways: GatewayInfo[] }) {
  const { sp, set } = useBoardUrl();
  const caps = useCapabilities();
  const spKey = sp.toString();
  const dir = caps.departures && sp.get('dir') === 'dep' ? 'dep' : 'arr';
  const rawPage = sp.get('page');
  const pageParam = rawPage != null ? (Number.isFinite(Number(rawPage)) && Number(rawPage) >= 1 ? Math.floor(Number(rawPage)) : 1) : null;

  // Without ?page, the first response says which page holds "now"; then we fetch that page.
  const key0 = flightKey(sp, null);
  const r0 = useApi<FlightListResponse>(pageParam == null ? key0 : null, { refreshInterval: REFRESH_MS, revalidateOnMount: !(key0 in fallback) });
  const nowPage = pageParam == null && r0.data && !r0.isLoading ? r0.data.nowPage : null;
  const targetPage = pageParam ?? (nowPage && nowPage > 1 ? nowPage : null);
  const keyN = targetPage ? flightKey(sp, targetPage) : null;
  const rN = useApi<FlightListResponse>(keyN, { refreshInterval: REFRESH_MS, revalidateOnMount: !(keyN != null && keyN in fallback) });

  const ready = keyN ? rN.data : pageParam == null && !r0.isLoading ? r0.data : undefined;
  const lastRef = useRef<FlightListResponse | null>(null);
  const display = ready ?? lastRef.current;
  useEffect(() => { if (ready) lastRef.current = ready; }, [ready]);
  const busy = (pageParam == null && r0.isLoading) || (keyN != null && rN.isLoading);
  const validating = r0.isValidating || rN.isValidating;
  const error = (keyN ? rN.error : r0.error) ?? null;

  const { mutate: m0 } = r0, { mutate: mN } = rN;
  const refresh = useCallback(() => { void m0(); void mN(); }, [m0, mN]);

  // Catch up when the tab becomes visible again after a while.
  const updatedAt = display?.updatedAt;
  useEffect(() => {
    const onVis = () => { if (document.visibilityState === 'visible' && updatedAt && Date.now() - Date.parse(updatedAt) > REFRESH_MS) refresh(); };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, [updatedAt, refresh]);

  const pages = display ? Math.max(1, Math.ceil(display.total / display.pageSize)) : 1;
  const curPage = display?.page ?? 1;

  // Warm the next page once the current one is on screen.
  useEffect(() => {
    if (!display || busy || curPage >= pages) return;
    const t = setTimeout(() => { void prefetchApi(flightKey(new URLSearchParams(spKey), curPage + 1)); }, 350);
    return () => clearTimeout(t);
  }, [display, busy, curPage, pages, spKey]);
  const warm = (n: number) => { void prefetchApi(flightKey(sp, n)); };

  const topRef = useRef<HTMLDivElement>(null);
  const go = (n: number) => {
    set({ page: n });
    const el = topRef.current;
    if (el && el.getBoundingClientRect().top < 0) el.scrollIntoView({ block: 'start', behavior: 'smooth' });
  };

  /* filter state */
  const gateway = (sp.get('gateway') ?? '').toUpperCase();
  const dateParam = sp.get('date');
  const activeDate = isDateStr(dateParam) ? dateParam : today;
  const kind = sp.get('kind') ?? '';
  const airline = (sp.get('airline') ?? '').toUpperCase();
  const q = sp.get('q') ?? '';
  const consol = ['1', 'true', 'yes'].includes((sp.get('consol') ?? '').toLowerCase());
  const statuses = (sp.get('status') ?? '').split(',').map(s => s.trim()).filter(Boolean);
  const hasFilters = CLEARABLE.some(k => k !== 'page' && sp.has(k));
  const clear = () => set(Object.fromEntries(CLEARABLE.map(k => [k, null])));
  // Search applies on a 300 ms debounce; the arrow button / Enter applies immediately.
  const [qv, setQv] = useState(q);
  const qPushed = useRef(q);
  useEffect(() => { if (q !== qPushed.current) { qPushed.current = q; setQv(q); } }, [q]);
  useEffect(() => {
    if (qv.trim() === qPushed.current) return;
    const t = setTimeout(() => { qPushed.current = qv.trim(); set({ q: qv.trim() || null }); }, 300);
    return () => clearTimeout(t);
  }, [qv, set]);
  const applyNow = () => { qPushed.current = qv.trim(); set({ q: qv.trim() || null }); };
  const [moreOpen, setMoreOpen] = useState(!!gateway || consol || statuses.length > 0);
  const moreCount = (gateway ? 1 : 0) + (consol ? 1 : 0) + statuses.length;

  const facets = display?.facets;
  const airlineOptions = (facets?.airlines ?? []).map(a => ({ value: a.code, label: `${a.code} · ${a.name}`, count: a.count }));
  if (airline && !airlineOptions.some(o => o.value === airline)) airlineOptions.unshift({ value: airline, label: airline, count: 0 });
  const statusChips = (facets?.statuses ?? []).map(s => ({ name: s.status as string, count: s.count }));
  for (const s of statuses) if (!statusChips.some(c => c.name.toLowerCase() === s.toLowerCase())) statusChips.push({ name: s, count: 0 });
  const toggleStatus = (name: string) => {
    const has = statuses.some(s => s.toLowerCase() === name.toLowerCase());
    const next = has ? statuses.filter(s => s.toLowerCase() !== name.toLowerCase()) : [...statuses, name];
    set({ status: next.length ? next.join(',') : null });
  };
  const back = boardQuery(sp);
  const gwName = gateways.find(g => g.code === gateway)?.city ?? (gateway || undefined);
  const gwChips = gateway && !gateways.some(g => g.code === gateway) ? [{ code: gateway }, ...gateways] : gateways;

  return (
    <>
      {/* direction tabs */}
      <div className="border-b border-line"><DirTabs /></div>

      {/* filters */}
      <form onSubmit={e => { e.preventDefault(); applyNow(); }} className={`mt-8 grid gap-4 sm:grid-cols-2 lg:items-end ${caps.flightKinds ? 'lg:grid-cols-[repeat(4,minmax(0,1fr))_auto]' : 'lg:grid-cols-[repeat(3,minmax(0,1fr))_auto]'}`}>
        <Field label="Search">
          <input type="search" value={qv} onChange={e => setQv(e.target.value)} placeholder="Origin, airline or flight" maxLength={60} className={`${fieldCls} [&::-webkit-search-cancel-button]:hidden`} />
        </Field>
        <Field label="Date">
          <input type="date" value={activeDate} onChange={e => set({ date: isDateStr(e.target.value) && e.target.value !== today ? e.target.value : null })} className={`${fieldCls} num`} />
        </Field>
        {caps.flightKinds && (
          <SelectField label="Flight type" value={kind} onChange={v => set({ kind: v || null })}>
            {KINDS.map(k => <option key={k.v} value={k.v}>{k.label}</option>)}
          </SelectField>
        )}
        <SelectField label="Company" value={airline} onChange={v => set({ airline: v || null })}>
          <option value="">All companies</option>
          {airlineOptions.map(o => <option key={o.value} value={o.value}>{o.label} ({o.count})</option>)}
        </SelectField>
        <button type="submit" aria-label="Apply filters" title="Apply filters" className={`grid h-[52px] w-full place-items-center border border-ink bg-white text-ink transition hover:bg-ink hover:text-white lg:col-span-1 lg:w-[52px] ${caps.flightKinds ? 'sm:col-span-2' : ''}`}>
          <Icon name="arrowRight" size={22} strokeWidth={2} />
        </button>
      </form>

      {/* more filters */}
      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
        <button type="button" aria-expanded={moreOpen} aria-controls="more-filters" onClick={() => setMoreOpen(o => !o)} className="inline-flex h-9 items-center gap-1.5 font-sans text-[14px] font-semibold text-navy hover:text-red">
          <Icon name="chevronDown" size={16} className={`transition ${moreOpen ? 'rotate-180' : ''}`} />More filters
          {moreCount > 0 && <span className="num grid h-5 min-w-5 place-items-center rounded-full bg-navy px-1 text-[12px] text-white">{moreCount}</span>}
        </button>
        {hasFilters && (
          <button type="button" onClick={clear} className="inline-flex h-9 items-center gap-1.5 font-sans text-[14px] font-semibold text-red hover:underline">
            <Icon name="close" size={14} />Clear filters
          </button>
        )}
      </div>
      {moreOpen && (
        <div id="more-filters" className="mt-2 grid gap-4 border border-line bg-ice p-4 lg:grid-cols-[auto_1fr_auto] lg:items-start">
          <Group label="Gateway">
            <div className="flex flex-wrap gap-1.5">
              <Chip on={!gateway} onClick={() => set({ gateway: null })}>All</Chip>
              {gwChips.map(g => <Chip key={g.code} on={gateway === g.code} onClick={() => set({ gateway: g.code })}><span className="board tracking-[.06em]">{g.code}</span></Chip>)}
            </div>
          </Group>
          <Group label="Status">
            <div className="flex flex-wrap gap-1.5">
              {statusChips.length === 0 && <span className="text-[13px] text-mute">No statuses for these filters.</span>}
              {statusChips.map(st => (
                <Chip key={st.name} on={statuses.some(x => x.toLowerCase() === st.name.toLowerCase())} onClick={() => toggleStatus(st.name)} count={st.count}>{st.name}</Chip>
              ))}
            </div>
          </Group>
          <button type="button" role="switch" aria-checked={consol} onClick={() => set({ consol: consol ? null : true })}
            className={`flex h-10 items-center gap-2.5 whitespace-nowrap border px-3 text-[14px] font-semibold transition lg:mt-5 ${consol ? 'border-red bg-badbg text-red' : 'border-line bg-white text-ink hover:border-navy'}`}>
            <span className={`relative h-5 w-9 shrink-0 rounded-full transition ${consol ? 'bg-red' : 'bg-pale'}`} aria-hidden>
              <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all ${consol ? 'left-[18px]' : 'left-0.5'}`} />
            </span>
            Links consol on board
          </button>
        </div>
      )}

      {/* results header */}
      <div ref={topRef} className="mt-8 scroll-mt-20 flex flex-wrap items-center justify-between gap-3">
        <p className="text-[14px] text-mute">
          {display ? <><span className="num font-semibold text-ink">{fmtNum(display.total)}</span> {display.total === 1 ? 'flight' : 'flights'}{gwName ? ` · ${gwName}` : ' · all gateways'}</> : 'Loading flights…'}
        </p>
        <div className="flex items-center gap-2 text-[13px] text-mute" aria-live="polite">
          {display && <span>Updated <span className="num font-semibold text-ink">{fmtTime(display.updatedAt)}</span></span>}
          <button type="button" onClick={refresh} aria-label="Refresh board" title="Refresh now" className="grid h-9 w-9 place-items-center border border-line bg-white text-navy transition hover:border-navy">
            <svg viewBox="0 0 24 24" width={17} height={17} fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" className={validating ? 'animate-spin motion-reduce:animate-none' : ''} aria-hidden>
              <path d="M20 12a8 8 0 1 1-2.6-5.9" /><path d="M20 4v5h-5" />
            </svg>
          </button>
        </div>
      </div>

      {/* rows */}
      <div className="relative mt-4" aria-busy={busy}>
        <div aria-hidden className={`pointer-events-none absolute inset-x-0 -top-1 z-10 h-0.5 overflow-hidden rounded-full transition-opacity ${busy ? 'opacity-100' : 'opacity-0'}`}>
          <div className="skel h-full w-full !rounded-none bg-pale" />
        </div>
        {error && !display ? (
          <Notice>Flights could not be loaded. <button type="button" onClick={refresh} className="font-semibold underline">Try again</button></Notice>
        ) : !display ? (
          <BoardSkeleton rowsOnly />
        ) : display.rows.length === 0 ? (
          <EmptyState icon="plane" title="No flights match"
            body={hasFilters ? 'Nothing on the board for this combination. Try another day or fewer filters.' : caps.mode === 'live' ? 'No Links air imports are recorded on a flight this day.' : `No ${dir === 'arr' ? 'arrivals' : 'departures'} scheduled for this day.`}
            action={hasFilters ? <button type="button" onClick={clear} className="inline-flex h-11 items-center border border-ink bg-white px-5 text-[15px] font-semibold text-ink transition hover:bg-ink hover:text-white">Clear filters</button> : undefined} />
        ) : (
          <div className={`transition-opacity ${busy ? 'opacity-60' : ''}`}>
            {display.window && (
              <Notice tone="info" className="mb-4">
                No Links flights on {fmtDate(display.date, { year: true })}{hasFilters ? ' for these filters' : ''}. Showing Links arrivals from {fmtDate(display.window.from)} to {fmtDate(display.window.to, { year: true })}; pick a date to see one day.
              </Notice>
            )}
            <FlightList rows={display.rows} dir={display.dir} nowAt={display.nowPage != null ? fmtTime(display.updatedAt) : undefined} nowMs={Date.parse(display.updatedAt)} page={curPage} pages={pages} back={back} />
          </div>
        )}
      </div>

      {display && display.rows.length > 0 && (
        <div className="mt-5">
          <Pager page={curPage} pages={pages} total={display.total} pageSize={display.pageSize} onGo={go} onWarm={warm} />
          <p className="mt-4 flex items-center gap-2 text-[13px] text-mute">
            <span className="board inline-flex h-5 items-center rounded bg-badbg px-1.5 text-[12px] font-semibold text-red">LINKS ×n</span>
            {caps.mode === 'live' ? (
              <span>
                flights carrying Links consol air waybills. Flights and dates come from Links shipment records; times in {siteTzLabel()} are shown when known.
                {caps.liveStatusBy ? <> Live status by {caps.liveStatusBy}.</> : null}
              </span>
            ) : (
              <>flights carrying Links consol air waybills. Times in {siteTzLabel()}. Estimated times appear a few hours before arrival.</>
            )}
          </p>
        </div>
      )}
    </>
  );
}

export function FlightsClient(props: { fallback: Record<string, FlightListResponse>; today: string; gateways: GatewayInfo[] }) {
  return (
    <Suspense fallback={<BoardSkeleton />}>
      <SWRConfig value={{ fallback: props.fallback }}>
        <Board {...props} />
      </SWRConfig>
    </Suspense>
  );
}
