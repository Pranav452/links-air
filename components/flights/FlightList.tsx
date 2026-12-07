'use client';
import { Fragment, type ReactNode } from 'react';
import type { Direction, FlightRow } from '@/lib/types';
import { fmtTime } from '@/lib/format';
import { zonedDate } from '@/lib/time';
import { FastLink } from '@/components/FastLink';
import { StatusPill } from '@/components/ui';
import { Icon } from '@/components/icons';
import { ConsolBadge, timeChange } from './atoms';

/** Index of the first row due at/after `nowMs` (the "now" line goes before it), or null when the line doesn't belong on this page. */
export function nowIndex(rows: FlightRow[], nowMs: number, page: number, pages: number): number | null {
  const idx = rows.findIndex(r => Date.parse(r.sched) >= nowMs);
  if (idx === -1) return page >= pages && rows.length ? rows.length : null; // everything on the last page is past
  return idx > 0 ? idx : null;
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
/** "2 December" from "YYYY-MM-DD". */
const longDay = (d: string) => `${Number(d.slice(8, 10))} ${MONTHS[Number(d.slice(5, 7)) - 1] ?? ''}`;

function NowLine({ at }: { at: string }) {
  return (
    <li className="px-1 py-0.5" aria-hidden={false}>
      <div className="flex items-center gap-3" role="separator" aria-label={`Now, ${at}`}>
        <span className="h-px flex-1 bg-red/50" />
        <span className="board inline-flex items-center gap-1.5 rounded-full bg-red px-2.5 py-0.5 text-[12px] font-semibold uppercase tracking-[.14em] text-white">
          <span className="h-1.5 w-1.5 rounded-full bg-white" />Now {at}
        </span>
        <span className="h-px flex-1 bg-red/50" />
      </div>
    </li>
  );
}

function DateHeading({ date }: { date: string }) {
  return (
    <li className="flex items-center gap-2.5 pt-2 text-ink first:pt-0">
      <Icon name="calendar" size={26} strokeWidth={1.7} />
      <h3 className="font-display text-[22px] font-bold leading-none sm:text-[26px]">{longDay(date)}</h3>
    </li>
  );
}

function PlaneLine() {
  return (
    <div className="relative flex w-full items-center text-red" aria-hidden>
      <span className="h-[2px] flex-1 bg-red" />
      <svg viewBox="0 0 24 24" width={20} height={20} fill="currentColor" className="-mx-0.5 shrink-0"><path d="M22 12 15.5 9.2 11.5 3H9.2l1.9 6.2H6L4.5 7H2.8l.9 5-.9 5h1.7L6 14.8h5.1L9.2 21h2.3l4-6.2z" /></svg>
      <span className="ml-0.5 h-[2px] w-1.5 bg-red" />
    </div>
  );
}

/** Big time + IATA code. `change` shows the new time with the scheduled one struck through above it. */
function EndPoint({ time, iata, align, change }: { time: string; iata: string; align: 'left' | 'right'; change?: { expected: string; sched: string; late: boolean } }) {
  return (
    <div className={`board relative flex flex-col ${align === 'right' ? 'items-end text-right' : 'items-start text-left'}`}>
      {change && <span className="absolute -top-[18px] text-[14px] font-medium leading-none text-mute line-through decoration-1">{fmtTime(change.sched)}</span>}
      <span className={`text-[32px] font-bold leading-none sm:text-[36px] ${change ? (change.late ? 'text-warn' : 'text-ok') : 'text-ink'}`}>{time}</span>
      <span className="mt-1.5 text-[17px] font-medium uppercase leading-none tracking-[.06em] text-red">{iata}</span>
    </div>
  );
}

function Pill({ tone, children }: { tone: 'red' | 'navy'; children: ReactNode }) {
  return <span className={`inline-flex h-6 items-center whitespace-nowrap rounded-full border px-2.5 font-display text-[14px] font-medium ${tone === 'red' ? 'border-red text-red' : 'border-navy text-navy'}`}>{children}</span>;
}

function FlightCard({ f, href }: { f: FlightRow; href: string }) {
  const arr = f.direction === 'arr';
  const { changed, expected, late } = timeChange(f);
  // Live ERP data has dates only: show "—" (the date heading above carries the day), never a made-up 00:00.
  const gwTime = f.timeKnown ? fmtTime(changed && expected ? expected : f.sched) : '—';
  const gwChange = f.timeKnown && changed && expected ? { expected, sched: f.sched, late } : undefined;
  const otherTime = f.otherEndSched ? fmtTime(f.otherEndSched) : '—';
  const left = arr ? { time: otherTime, iata: f.otherEnd.iata } : { time: gwTime, iata: f.gateway, change: gwChange };
  const right = arr ? { time: gwTime, iata: f.gateway, change: gwChange } : { time: otherTime, iata: f.otherEnd.iata };
  return (
    <li className="grid border border-ink bg-white md:grid-cols-[minmax(0,1.2fr)_minmax(0,.8fr)_minmax(0,1.6fr)]">
      {/* route */}
      <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 px-5 py-6 sm:gap-4 sm:px-7">
        <EndPoint {...left} align="left" />
        <div className="board flex min-w-0 flex-col items-center gap-1.5 self-start pt-[13px]">
          <PlaneLine />
          <span className="max-w-full truncate text-[22px] font-bold italic leading-none tracking-[.03em] text-ink sm:text-[24px]" title={f.flightNo}>{f.flightNo}</span>
        </div>
        <EndPoint {...right} align="right" />
      </div>
      {/* airline */}
      <div className="flex items-center justify-center border-t border-ink px-5 py-4 text-center md:border-l md:border-t-0">
        <span className="font-display text-[20px] font-bold uppercase leading-tight tracking-[.01em] text-ink sm:text-[22px]" title={f.airline.name}>{f.airline.name}</span>
      </div>
      {/* badges + details */}
      <div className="flex flex-col gap-4 border-t border-ink px-5 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-7 md:border-l md:border-t-0">
        <div className="flex flex-wrap items-center gap-2">
          <Pill tone="red">Cargo</Pill>
          {f.kind === 'belly' && <Pill tone="navy">Passengers</Pill>}
          <StatusPill status={f.status} />
          {f.consolCount > 0 && <ConsolBadge count={f.consolCount} />}
          {!f.timeKnown && <span className="font-sans text-[13px] text-mute">Time TBC</span>}
          {f.remark && (f.status === 'Diverted' || f.status === 'Cancelled' || !f.timeKnown) && <span className="w-full font-sans text-[12px] text-mute">{f.remark}</span>}
          {f.cargoOrigin && <span className="w-full font-sans text-[12px] text-mute">Links cargo from {f.cargoOrigin.city} ({f.cargoOrigin.iata})</span>}
          {f.statusBy && <span className="w-full font-sans text-[11px] text-mute">Live status by {f.statusBy}</span>}
        </div>
        <FastLink href={href} prefetch={false} aria-label={`View details of flight ${f.flightNo}`}
          className="inline-flex h-11 shrink-0 items-center justify-center border border-ink px-5 font-sans text-[15px] font-medium uppercase tracking-[.02em] text-ink transition hover:bg-ink hover:text-white focus-visible:bg-ink focus-visible:text-white">
          View details
        </FastLink>
      </div>
    </li>
  );
}

export function FlightList({ rows, dir, nowAt, nowMs, page, pages, back }: { rows: FlightRow[]; dir: Direction; nowAt?: string; nowMs?: number; page: number; pages: number; back: string }) {
  const idx = nowAt && nowMs != null ? nowIndex(rows, nowMs, page, pages) : null;
  const href = (id: string) => `/flights/${id}${back ? `?back=${encodeURIComponent(back)}` : ''}`;
  let lastDay = '';
  return (
    <ul className="flex flex-col gap-4" aria-label={dir === 'arr' ? 'Cargo arrivals' : 'Cargo departures'}>
      {rows.map((f, i) => {
        const day = zonedDate(Date.parse(f.sched));
        const head = day !== lastDay;
        lastDay = day;
        return (
          <Fragment key={f.id}>
            {head && <DateHeading date={day} />}
            {idx === i && nowAt && <NowLine at={nowAt} />}
            <FlightCard f={f} href={href(f.id)} />
          </Fragment>
        );
      })}
      {idx === rows.length && nowAt && <NowLine at={nowAt} />}
    </ul>
  );
}
