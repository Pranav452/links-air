/**
 * Shared UI kit. Everything defined in this file is server-safe (no hooks) and can be used from
 * server or client components. The interactive, URL-synced controls (Pager, SearchInput, Select,
 * Tabs) live in ./ui-client and are re-exported here, so pages import everything from '@/components/ui'.
 */
import Link from 'next/link';
import type { ReactNode } from 'react';
import type { FlightStatus, LegStatus, ShipmentStatus } from '@/lib/types';
import { RouteLines } from './RouteLines';
import { Icon, type IconName } from './icons';

export { Pager, SearchInput, Select, Tabs } from './ui-client';
export type { SelectOption, TabItem } from './ui-client';

/* ───────── layout ───────── */

/** Centered page width (1200px) with a 16px mobile gutter. */
export function Container({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`mx-auto w-full max-w-[1200px] px-4 sm:px-6 ${className}`}>{children}</div>;
}

export type SectionTone = 'ice' | 'white' | 'deep' | 'none';

/**
 * Vertical page section with an optional heading row.
 * tone: background ('ice' default page bg, 'white', 'deep' navy band, 'none').
 */
export function Section({
  children, tone = 'none', id, eyebrow, title, intro, action, className = '', containerClassName = '',
}: {
  children?: ReactNode; tone?: SectionTone; id?: string; eyebrow?: string; title?: ReactNode; intro?: ReactNode;
  action?: ReactNode; className?: string; containerClassName?: string;
}) {
  const bg = { ice: 'bg-ice', white: 'bg-white', deep: 'bg-deep text-white on-dark', none: '' }[tone];
  return (
    <section id={id} className={`py-12 sm:py-16 ${bg} ${className}`}>
      <Container className={containerClassName}>
        {(eyebrow || title || action) && <SectionHeading eyebrow={eyebrow} title={title} intro={intro} action={action} dark={tone === 'deep'} />}
        {children}
      </Container>
    </section>
  );
}

export function SectionHeading({ eyebrow, title, intro, action, dark = false }: { eyebrow?: string; title?: ReactNode; intro?: ReactNode; action?: ReactNode; dark?: boolean }) {
  return (
    <div className="mb-7 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="max-w-2xl">
        {eyebrow && <div className={`eyebrow ${dark ? 'on-dark' : ''}`}>{eyebrow}</div>}
        {title && <h2 className={`mt-2 font-display text-[26px] font-bold leading-tight sm:text-[32px] ${dark ? 'text-white' : 'text-ink'}`}>{title}</h2>}
        {intro && <p className={`mt-2 text-[15px] leading-relaxed ${dark ? 'text-pale' : 'text-mute'}`}>{intro}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

export interface Crumb { label: string; href?: string }

/**
 * Deep navy hero band with the route-line graphic.
 * size 'lg' for the home page, 'md' (default) for inner pages. `children` renders under the intro
 * (search box, TrackBox, tabs…); `aside` renders in a right column on large screens.
 */
export function PageHero({
  eyebrow, title, intro, children, aside, crumbs, size = 'md', className = '',
}: {
  eyebrow?: string; title: ReactNode; intro?: ReactNode; children?: ReactNode; aside?: ReactNode;
  crumbs?: Crumb[]; size?: 'md' | 'lg'; className?: string;
}) {
  const pad = size === 'lg' ? 'pt-12 pb-20 sm:pt-16 sm:pb-28' : 'pt-10 pb-12 sm:pt-12 sm:pb-16';
  return (
    <section className={`on-dark relative isolate overflow-hidden bg-deep text-white ${className}`}>
      <RouteLines className="absolute inset-0 -z-10 h-full w-full" />
      <Container className={pad}>
        {crumbs && crumbs.length > 0 && (
          <nav aria-label="Breadcrumb" className="mb-5 flex flex-wrap items-center gap-1.5 text-[13px] text-pale">
            {crumbs.map((c, i) => (
              <span key={`${c.label}-${i}`} className="inline-flex items-center gap-1.5">
                {i > 0 && <Icon name="chevronRight" size={14} className="text-peri" />}
                {c.href ? <Link href={c.href} className="hover:text-white">{c.label}</Link> : <span aria-current="page" className="text-white/90">{c.label}</span>}
              </span>
            ))}
          </nav>
        )}
        <div className={aside ? 'grid items-center gap-10 lg:grid-cols-[1.1fr_.9fr]' : ''}>
          <div className="rise max-w-3xl">
            {eyebrow && <div className="eyebrow on-dark">{eyebrow}</div>}
            <h1 className={`mt-3 font-display font-bold leading-[1.05] tracking-tight ${size === 'lg' ? 'text-[36px] sm:text-[52px] lg:text-[60px]' : 'text-[30px] sm:text-[42px]'}`}>{title}</h1>
            {intro && <p className={`mt-4 max-w-2xl leading-relaxed text-pale ${size === 'lg' ? 'text-[16px] sm:text-[18px]' : 'text-[15px] sm:text-[17px]'}`}>{intro}</p>}
            {children && <div className="mt-7">{children}</div>}
          </div>
          {aside && <div className="rise min-w-0" style={{ animationDelay: '120ms' }}>{aside}</div>}
        </div>
      </Container>
    </section>
  );
}

/* ───────── surfaces ───────── */

/** White card. With `href` the whole card is a link with a hover lift. */
export function Card({
  children, className = '', href, title, right, pad = true,
}: { children?: ReactNode; className?: string; href?: string; title?: ReactNode; right?: ReactNode; pad?: boolean }) {
  const body = (
    <>
      {(title || right) && (
        <header className="mb-4 flex items-start justify-between gap-3">
          {title && <h3 className="text-[16px] font-bold text-ink">{title}</h3>}
          {right}
        </header>
      )}
      {children}
    </>
  );
  const cls = `block min-w-0 rounded-2xl border border-line bg-white shadow-[0_4px_18px_rgba(22,28,70,.06)] ${pad ? 'p-5 sm:p-6' : ''} ${className}`;
  return href ? (
    <Link href={href} className={`${cls} transition hover:-translate-y-0.5 hover:border-pale hover:shadow-[0_10px_28px_rgba(22,28,70,.12)]`}>{body}</Link>
  ) : (
    <div className={cls}>{body}</div>
  );
}

/* ───────── badges & status ───────── */

export type Tone = 'navy' | 'deep' | 'red' | 'ok' | 'okSolid' | 'warn' | 'warnSolid' | 'bad' | 'mist' | 'ice' | 'outline' | 'darkGlass';

const TONE: Record<Tone, string> = {
  navy: 'bg-navy text-white',
  deep: 'bg-deep text-white',
  red: 'bg-red text-white',
  ok: 'bg-okbg text-ok',
  okSolid: 'bg-ok text-white',
  warn: 'bg-warnbg text-warn',
  warnSolid: 'bg-warn text-white',
  bad: 'bg-badbg text-red',
  mist: 'bg-mist text-navy',
  ice: 'bg-ice text-mute border border-line',
  outline: 'border border-line text-ink bg-white',
  darkGlass: 'bg-white/10 text-white border border-white/15',
};

/** Small rounded label. */
export function Badge({ children, tone = 'mist', icon, className = '', title }: { children: ReactNode; tone?: Tone; icon?: IconName; className?: string; title?: string }) {
  return (
    <span title={title} className={`inline-flex h-6 items-center gap-1 whitespace-nowrap rounded-full px-2.5 text-[12px] font-semibold ${TONE[tone]} ${className}`}>
      {icon && <Icon name={icon} size={13} />}
      {children}
    </span>
  );
}

export type AnyStatus = FlightStatus | ShipmentStatus | LegStatus;

/** Every flight, shipment and leg status → tone. */
export const STATUS_TONE: Record<AnyStatus, Tone> = {
  // flights
  Scheduled: 'ice',
  'On time': 'ok',
  Delayed: 'warn',
  Departed: 'mist',
  Airborne: 'navy',
  Landed: 'ok',
  Arrived: 'okSolid',
  Cancelled: 'bad',
  Diverted: 'warnSolid',
  // shipments
  Booked: 'ice',
  Received: 'mist',
  Manifested: 'mist',
  'In transit': 'navy',
  'At handler': 'ok',
  Notified: 'ok',
  'In customs': 'warn',
  'Customs cleared': 'ok',
  Delivered: 'okSolid',
  // legs
  Planned: 'ice',
};

/** Tone on the dark flight board: text colour only, with a dot. */
const DARK_TEXT: Record<Tone, string> = {
  ice: 'text-pale', ok: 'text-[#7DDCB8]', okSolid: 'text-[#7DDCB8]', warn: 'text-[#F5C26B]', warnSolid: 'text-[#F5C26B]',
  bad: 'text-redl', mist: 'text-white', navy: 'text-[#A9B6FF]', deep: 'text-white', red: 'text-redl', outline: 'text-white', darkGlass: 'text-white',
};

/** Coloured status pill for any FlightStatus, ShipmentStatus or LegStatus. `onDark` for the navy board. */
export function StatusPill({ status, onDark = false, className = '' }: { status: AnyStatus; onDark?: boolean; className?: string }) {
  const tone = STATUS_TONE[status] ?? 'ice';
  if (onDark) {
    return (
      <span className={`board inline-flex items-center gap-1.5 whitespace-nowrap text-[14px] font-semibold uppercase ${DARK_TEXT[tone]} ${className}`}>
        <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden />
        {status}
      </span>
    );
  }
  return (
    <span className={`inline-flex h-6 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 text-[12px] font-semibold ${TONE[tone]} ${className}`}>
      <span className="h-1.5 w-1.5 rounded-full bg-current opacity-80" aria-hidden />
      {status}
    </span>
  );
}

/* ───────── buttons ───────── */

type BtnVariant = 'red' | 'navy' | 'outline' | 'ghostDark' | 'white';
const BTN: Record<BtnVariant, string> = {
  red: 'bg-red text-white hover:bg-[#bf2f2a] shadow-[0_6px_16px_rgba(211,58,53,.28)]',
  navy: 'bg-navy text-white hover:bg-deep',
  outline: 'border border-line bg-white text-ink hover:border-navy',
  ghostDark: 'border border-white/25 text-white hover:bg-white/10',
  white: 'bg-white text-deep hover:bg-ice',
};

/** Link styled as a button. */
export function ButtonLink({ href, children, variant = 'red', icon, className = '', prefetch }: { href: string; children: ReactNode; variant?: BtnVariant; icon?: IconName; className?: string; prefetch?: boolean }) {
  return (
    <Link href={href} prefetch={prefetch} className={`inline-flex h-11 items-center justify-center gap-2 whitespace-nowrap rounded-xl px-5 text-[15px] font-semibold transition ${BTN[variant]} ${className}`}>
      {children}
      {icon && <Icon name={icon} size={17} />}
    </Link>
  );
}

/** Text link with an arrow, e.g. "Full flight board →". */
export function ArrowLink({ href, children, className = '', dark = false }: { href: string; children: ReactNode; className?: string; dark?: boolean }) {
  return (
    <Link href={href} className={`group inline-flex items-center gap-1.5 text-[14px] font-semibold ${dark ? 'text-white hover:text-pale' : 'text-navy hover:text-red'} ${className}`}>
      {children}
      <Icon name="arrowRight" size={16} className="transition group-hover:translate-x-0.5" />
    </Link>
  );
}

/* ───────── states ───────── */

export function EmptyState({ title, body, action, icon = 'search', className = '' }: { title: string; body?: ReactNode; action?: ReactNode; icon?: IconName; className?: string }) {
  return (
    <div className={`flex flex-col items-center rounded-2xl border border-dashed border-pale bg-white px-6 py-12 text-center ${className}`}>
      <span className="grid h-12 w-12 place-items-center rounded-full bg-mist text-navy"><Icon name={icon} size={22} /></span>
      <h3 className="mt-4 text-[17px] font-bold text-ink">{title}</h3>
      {body && <p className="mt-1.5 max-w-md text-[14px] text-mute">{body}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

/** Inline error / notice box. */
export function Notice({ children, tone = 'bad', className = '' }: { children: ReactNode; tone?: 'bad' | 'warn' | 'info'; className?: string }) {
  const t = { bad: 'bg-badbg text-red', warn: 'bg-warnbg text-warn', info: 'bg-mist text-navy' }[tone];
  return (
    <div role={tone === 'bad' ? 'alert' : 'status'} className={`flex items-start gap-2.5 rounded-xl px-4 py-3 text-[14px] ${t} ${className}`}>
      <Icon name={tone === 'info' ? 'info' : 'alert'} size={18} className="mt-px" />
      <div>{children}</div>
    </div>
  );
}

/* ───────── skeletons ───────── */

export const Skeleton = ({ className = '', dark = false }: { className?: string; dark?: boolean }) => <div aria-hidden className={`skel ${dark ? 'skel-dark' : ''} ${className}`} />;

/** Table-like loading rows. */
export function SkeletonRows({ rows = 6, cols = 5, className = '' }: { rows?: number; cols?: number; className?: string }) {
  return (
    <div role="status" aria-label="Loading" className={`overflow-hidden rounded-2xl border border-line bg-white ${className}`}>
      <div className="flex gap-4 border-b border-line bg-ice px-4 py-3">{Array.from({ length: cols }, (_, i) => <Skeleton key={i} className="h-3 flex-1" />)}</div>
      {Array.from({ length: rows }, (_, r) => (
        <div key={r} className="flex items-center gap-4 border-b border-line px-4 py-4 last:border-0">
          {Array.from({ length: cols }, (_, c) => <Skeleton key={c} className={`h-4 flex-1 ${c === 0 ? 'max-w-[70px]' : ''}`} />)}
        </div>
      ))}
    </div>
  );
}

export function SkeletonCards({ count = 3, className = '' }: { count?: number; className?: string }) {
  return (
    <div role="status" aria-label="Loading" className={`grid gap-4 sm:grid-cols-2 lg:grid-cols-3 ${className}`}>
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="rounded-2xl border border-line bg-white p-6">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="mt-4 h-6 w-3/4" />
          <Skeleton className="mt-3 h-4 w-full" />
          <Skeleton className="mt-2 h-4 w-2/3" />
        </div>
      ))}
    </div>
  );
}

/** Full-page loading state used by loading.tsx files: hero band + rows. */
export function PageSkeleton({ variant = 'rows' }: { variant?: 'rows' | 'cards' }) {
  return (
    <>
      <section className="bg-deep">
        <Container className="pt-10 pb-12 sm:pt-12 sm:pb-16">
          <Skeleton dark className="h-3 w-28" />
          <Skeleton dark className="mt-4 h-10 w-2/3 max-w-[520px]" />
          <Skeleton dark className="mt-4 h-4 w-full max-w-[560px]" />
          <Skeleton dark className="mt-2 h-4 w-1/2 max-w-[380px]" />
        </Container>
      </section>
      <Container className="py-10">{variant === 'rows' ? <SkeletonRows rows={8} /> : <SkeletonCards count={6} />}</Container>
    </>
  );
}

/* ───────── placeholder for pages built in phase B ───────── */

export function ComingSoon({ title = 'Coming in phase B', body, backHref = '/', backLabel = 'Back to home' }: { title?: string; body?: ReactNode; backHref?: string; backLabel?: string }) {
  return (
    <Container className="py-12 sm:py-16">
      <EmptyState icon="clock" title={title} body={body ?? 'This page is part of the next build phase.'} action={<ButtonLink href={backHref} variant="outline" icon="arrowRight">{backLabel}</ButtonLink>} />
    </Container>
  );
}
