'use client';
/**
 * Interactive, URL-synced controls. Re-exported from '@/components/ui'.
 * Each one wraps itself in <Suspense> (they read useSearchParams), so pages need no extra boundary.
 */
import Link from 'next/link';
import { Suspense, useEffect, useRef, useState, type ReactNode } from 'react';
import { patchQuery, prefetchApi, useQueryState } from '@/lib/client';
import { Icon } from './icons';

/* ───────── Pager ───────── */

export interface PagerProps {
  page: number;
  pageSize: number;
  total: number;
  /** Search param holding the page (default "page"). */
  param?: string;
  /**
   * API path backing this list (e.g. "/api/flights"). When set, hovering / focusing a page link
   * SWR-preloads `${apiPath}?<current params with page=n>` so the next page renders instantly.
   */
  apiPath?: string;
  /** Search params to forward to the API prefetch (default: all current params). */
  apiKeys?: readonly string[];
  className?: string;
}

function pageList(page: number, pages: number): (number | '…')[] {
  if (pages <= 7) return Array.from({ length: pages }, (_, i) => i + 1);
  const out: (number | '…')[] = [1];
  const from = Math.max(2, page - 1), to = Math.min(pages - 1, page + 1);
  if (from > 2) out.push('…');
  for (let i = from; i <= to; i++) out.push(i);
  if (to < pages - 1) out.push('…');
  out.push(pages);
  return out;
}

function PagerInner({ page, pageSize, total, param = 'page', apiPath, apiKeys, className = '' }: PagerProps) {
  const { sp, hrefWith } = useQueryState();
  const pages = Math.max(1, Math.ceil(total / pageSize));
  if (total <= pageSize) {
    return <p className={`text-[13px] text-mute ${className}`}>{total} {total === 1 ? 'result' : 'results'}</p>;
  }
  const href = (n: number) => hrefWith({ [param]: n === 1 ? null : n }, { resetPage: false });
  const warm = (n: number) => {
    if (!apiPath) return;
    const base = new URLSearchParams();
    for (const [k, v] of sp) if (!apiKeys || apiKeys.includes(k)) base.set(k, v);
    const qs = patchQuery(base, { [param]: n === 1 ? null : n }, { resetPage: false });
    prefetchApi(qs ? `${apiPath}?${qs}` : apiPath);
  };
  const first = (page - 1) * pageSize + 1, last = Math.min(total, page * pageSize);
  const btn = 'inline-flex h-9 min-w-9 items-center justify-center rounded-lg px-2.5 text-[14px] font-semibold transition';
  return (
    <nav aria-label="Pagination" className={`flex flex-col items-center justify-between gap-3 sm:flex-row ${className}`}>
      <p className="text-[13px] text-mute"><span className="num text-ink">{first}–{last}</span> of <span className="num text-ink">{total}</span></p>
      <div className="flex flex-wrap items-center gap-1">
        {page > 1 ? (
          <Link href={href(page - 1)} scroll={false} onMouseEnter={() => warm(page - 1)} onFocus={() => warm(page - 1)} className={`${btn} border border-line bg-white text-ink hover:border-navy`} aria-label="Previous page"><Icon name="chevronLeft" size={16} /></Link>
        ) : (
          <span className={`${btn} border border-line bg-ice text-pale`} aria-hidden><Icon name="chevronLeft" size={16} /></span>
        )}
        {pageList(page, pages).map((n, i) =>
          n === '…' ? <span key={`e${i}`} className="px-1 text-mute">…</span> : (
            <Link key={n} href={href(n)} scroll={false} onMouseEnter={() => warm(n)} onFocus={() => warm(n)} aria-current={n === page ? 'page' : undefined}
              className={`${btn} num ${n === page ? 'bg-navy text-white' : 'border border-line bg-white text-ink hover:border-navy'}`}>{n}</Link>
          ),
        )}
        {page < pages ? (
          <Link href={href(page + 1)} scroll={false} onMouseEnter={() => warm(page + 1)} onFocus={() => warm(page + 1)} className={`${btn} border border-line bg-white text-ink hover:border-navy`} aria-label="Next page"><Icon name="chevronRight" size={16} /></Link>
        ) : (
          <span className={`${btn} border border-line bg-ice text-pale`} aria-hidden><Icon name="chevronRight" size={16} /></span>
        )}
      </div>
    </nav>
  );
}

/** Server-paginated pager driven by the URL (?page=n). */
export function Pager(props: PagerProps) {
  return <Suspense fallback={<div className="h-9" />}><PagerInner {...props} /></Suspense>;
}

/* ───────── SearchInput ───────── */

export interface SearchInputProps {
  /** Search param to sync (default "q"). Changing it resets ?page. */
  param?: string;
  placeholder?: string;
  /** Accessible label (visually hidden). */
  label?: string;
  debounceMs?: number;
  autoFocus?: boolean;
  /** Style for navy backgrounds (PageHero children). */
  onDark?: boolean;
  className?: string;
}

function SearchInputInner({ param = 'q', placeholder = 'Search…', label = 'Search', debounceMs = 300, autoFocus, onDark = false, className = '' }: SearchInputProps) {
  const { sp, set } = useQueryState();
  const urlValue = sp.get(param) ?? '';
  const [value, setValue] = useState(urlValue);
  const pushed = useRef(urlValue);
  // Follow external URL changes (back/forward, links) without fighting the user's typing.
  useEffect(() => { if (urlValue !== pushed.current) { pushed.current = urlValue; setValue(urlValue); } }, [urlValue]);
  useEffect(() => {
    if (value === pushed.current) return;
    const t = setTimeout(() => { pushed.current = value; set({ [param]: value.trim() || null }); }, debounceMs);
    return () => clearTimeout(t);
  }, [value, debounceMs, param, set]);
  const skin = onDark
    ? 'bg-white/10 border-white/20 text-white placeholder:text-pale/80 focus-within:border-white/60'
    : 'bg-white border-line text-ink placeholder:text-mute focus-within:border-navy';
  return (
    <label className={`flex h-11 items-center gap-2 rounded-xl border px-3 transition ${skin} ${className}`}>
      <span className="sr-only">{label}</span>
      <Icon name="search" size={18} className={onDark ? 'text-pale' : 'text-mute'} />
      <input
        type="search"
        value={value}
        onChange={e => setValue(e.target.value)}
        placeholder={placeholder}
        autoFocus={autoFocus}
        className="h-full w-full min-w-0 bg-transparent text-[15px] outline-none [&::-webkit-search-cancel-button]:hidden"
      />
      {value && (
        <button type="button" onClick={() => setValue('')} aria-label="Clear search" className={onDark ? 'text-pale hover:text-white' : 'text-mute hover:text-ink'}>
          <Icon name="close" size={16} />
        </button>
      )}
    </label>
  );
}

/** Debounced search box synced to ?q= (or `param`). */
export function SearchInput(props: SearchInputProps) {
  return <Suspense fallback={<div className={`h-11 rounded-xl border ${props.onDark ? 'border-white/20 bg-white/10' : 'border-line bg-white'} ${props.className ?? ''}`} />}><SearchInputInner {...props} /></Suspense>;
}

/* ───────── Select ───────── */

export interface SelectOption { value: string; label: string; count?: number }

export interface SelectProps {
  options: SelectOption[];
  /** Visible label above the control (also the accessible name). */
  label: string;
  /** URL-synced mode: search param to read/write (resets ?page). */
  param?: string;
  /** Controlled mode (when no `param`). */
  value?: string;
  onChange?: (value: string) => void;
  /** Adds a first option with value "" (e.g. "All airlines"). */
  allLabel?: string;
  hideLabel?: boolean;
  className?: string;
}

function SelectView({ options, label, value, onChange, allLabel, hideLabel, className = '' }: Omit<SelectProps, 'param'> & { value: string; onChange: (v: string) => void }) {
  return (
    <label className={`flex min-w-0 flex-col gap-1 ${className}`}>
      <span className={hideLabel ? 'sr-only' : 'lbl'}>{label}</span>
      <span className="relative">
        <select value={value} onChange={e => onChange(e.target.value)} className="h-11 w-full min-w-0 cursor-pointer appearance-none rounded-xl border border-line bg-white pl-3 pr-9 text-[14px] text-ink outline-none transition focus:border-navy">
          {allLabel != null && <option value="">{allLabel}</option>}
          {options.map(o => <option key={o.value} value={o.value}>{o.count != null ? `${o.label} (${o.count})` : o.label}</option>)}
        </select>
        <Icon name="chevronDown" size={16} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-mute" />
      </span>
    </label>
  );
}

function UrlSelect(props: SelectProps & { param: string }) {
  const { sp, set } = useQueryState();
  return <SelectView {...props} value={sp.get(props.param) ?? ''} onChange={v => set({ [props.param]: v || null })} />;
}

/** Native select, either URL-synced (`param`) or controlled (`value` + `onChange`). */
export function Select(props: SelectProps) {
  if (props.param) {
    const p = props as SelectProps & { param: string };
    return <Suspense fallback={<SelectView {...props} value="" onChange={() => {}} />}><UrlSelect {...p} /></Suspense>;
  }
  return <SelectView {...props} value={props.value ?? ''} onChange={props.onChange ?? (() => {})} />;
}

/* ───────── Tabs ───────── */

export interface TabItem { value: string; label: ReactNode; count?: number }

export interface TabsProps {
  /** Search param the tabs write (e.g. "dir"). Choosing the default tab removes the param. */
  param: string;
  tabs: TabItem[];
  /** Value when the param is absent (default: first tab). */
  defaultValue?: string;
  /** 'light' on white/ice, 'dark' inside PageHero. */
  variant?: 'light' | 'dark';
  /** Accessible name of the tab list. */
  label?: string;
  className?: string;
}

function TabsView({ tabs, active, hrefFor, variant = 'light', label, className = '' }: { tabs: TabItem[]; active: string; hrefFor: (v: string) => string; variant?: 'light' | 'dark'; label?: string; className?: string }) {
  const wrap = variant === 'dark' ? 'bg-white/10 border border-white/15' : 'bg-white border border-line';
  return (
    <nav aria-label={label ?? 'Tabs'} className={`scroll-x inline-flex max-w-full gap-1 rounded-xl p-1 ${wrap} ${className}`}>
      {tabs.map(t => {
        const on = t.value === active;
        const cls = on
          ? variant === 'dark' ? 'bg-white text-deep' : 'bg-navy text-white'
          : variant === 'dark' ? 'text-pale hover:text-white' : 'text-mute hover:text-ink';
        return (
          <Link key={t.value} href={hrefFor(t.value)} replace scroll={false} aria-current={on ? 'page' : undefined}
            className={`inline-flex h-9 shrink-0 items-center gap-2 whitespace-nowrap rounded-lg px-3.5 text-[14px] font-semibold transition ${cls}`}>
            {t.label}
            {t.count != null && <span className={`num rounded-md px-1.5 text-[12px] ${on ? 'bg-white/20' : variant === 'dark' ? 'bg-white/10' : 'bg-ice'}`}>{t.count}</span>}
          </Link>
        );
      })}
    </nav>
  );
}

function TabsInner({ param, tabs, defaultValue, ...rest }: TabsProps) {
  const { sp, hrefWith } = useQueryState();
  const def = defaultValue ?? tabs[0]?.value ?? '';
  const active = sp.get(param) ?? def;
  return <TabsView {...rest} tabs={tabs} active={active} hrefFor={v => hrefWith({ [param]: v === def ? null : v })} />;
}

/** URL-synced segmented tabs rendered as links (prefetchable, back-button friendly). */
export function Tabs(props: TabsProps) {
  const def = props.defaultValue ?? props.tabs[0]?.value ?? '';
  return (
    <Suspense fallback={<TabsView {...props} active={def} hrefFor={() => '#'} />}>
      <TabsInner {...props} />
    </Suspense>
  );
}
