import type { Metadata } from 'next';
import Link from 'next/link';
import { connection } from 'next/server';
import { capabilities, source } from '@/lib/source';
import { parseFlightNo } from '@/lib/refs';
import { isDateStr, siteToday } from '@/lib/time';
import { siteTzLabel } from '@/lib/site';
import { fmtDate, fmtTime, fmtDateTime, fmtKg, fmtTimeOr } from '@/lib/format';
import type { FlightRow } from '@/lib/types';
import { Badge, ButtonLink, Card, Container, EmptyState, PageHero, StatusPill } from '@/components/ui';
import { TrackBox } from '@/components/TrackBox';
import { Icon } from '@/components/icons';
import { SaveRecent } from '@/components/track/Recent';
import { TrackError } from '@/components/track/TrackError';

export async function generateMetadata({ params }: PageProps<'/track/flight/[no]'>): Promise<Metadata> {
  const { no } = await params;
  const p = parseFlightNo(decodeURIComponent(no));
  return { title: p.ok ? `Flight ${p.display}` : 'Track a flight', description: 'Cargo flight lookup at Links gateways.' };
}

function FlightCard({ f }: { f: FlightRow }) {
  const arr = f.direction === 'arr';
  const expected = f.actual ?? f.est ?? f.sched;
  const known = f.timeKnown;
  return (
    <Card href={`/flights/${f.id}`} className="group flex flex-col">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="board grid h-9 min-w-10 place-items-center rounded-lg bg-deep px-1.5 text-[15px] font-bold tracking-[.06em] text-white">{f.airline.code}</span>
          <div>
            <div className="board text-[24px] font-bold leading-none tracking-[.04em] text-ink">{f.flightNo}</div>
            <div className="mt-0.5 text-[12.5px] text-mute">{f.airline.name}</div>
          </div>
        </div>
        <StatusPill status={f.status} />
      </div>

      <div className="board mt-4 flex flex-wrap items-center gap-x-2 gap-y-1 text-[26px] font-bold leading-none tracking-[.05em] text-ink">
        <span>{arr ? f.otherEnd.iata : f.gateway}</span>
        {f.via && <><Icon name="arrowRight" size={16} className="text-pale" /><span className="text-[18px] text-mute">{f.via.iata}</span></>}
        <Icon name="arrowRight" size={16} className="text-red" />
        <span className="text-navy">{arr ? f.gateway : f.otherEnd.iata}</span>
      </div>
      <div className="mt-1 text-[13px] text-mute">{arr ? `${f.otherEnd.city} to ${f.gateway}` : `${f.gateway} to ${f.otherEnd.city}`} · {fmtKg(f.cargoKg)}{f.kind === 'unknown' ? ' Links cargo' : ''}</div>
      {f.cargoOrigin && <div className="text-[12.5px] text-mute">Links cargo from {f.cargoOrigin.city} ({f.cargoOrigin.iata})</div>}

      <dl className="mt-4 grid grid-cols-2 gap-3 border-t border-line pt-4">
        <div><dt className="lbl !text-[11px]">{arr ? 'Scheduled arrival' : 'Scheduled departure'}</dt><dd className={`num mt-0.5 font-semibold text-ink ${known ? 'text-[20px]' : 'text-[16px]'}`}>{fmtTimeOr(f.sched, known)}</dd><dd className="text-[12px] text-mute">{fmtDate(f.sched)}</dd></div>
        <div><dt className="lbl !text-[11px]">{f.actual ? (arr ? (known ? 'Landed' : 'Arrived') : 'Departed') : f.est ? 'Estimated' : 'Expected'}</dt><dd className={`num mt-0.5 font-semibold text-ink ${known ? 'text-[20px]' : 'text-[16px]'}`}>{fmtTimeOr(expected, known)}</dd><dd className="text-[12px] text-mute">{known ? fmtDateTime(expected) : fmtDate(expected)}</dd></div>
      </dl>

      <div className="mt-3 flex flex-wrap items-center gap-2 text-[12px]">
        <Badge tone="mist">{f.gateway} gateway</Badge>
        {f.kind !== 'unknown' && <Badge tone="ice">{f.kind === 'freighter' ? 'Freighter' : 'Belly'}{f.aircraft ? ` · ${f.aircraft}` : ''}</Badge>}
        {f.consolCount > 0 && <Badge tone="bad">LINKS ×{f.consolCount}</Badge>}
      </div>
      {f.remark && <p className="mt-3 text-[13px] text-warn">{f.remark}</p>}
      {f.statusBy && <p className="mt-2 text-[11.5px] text-mute">Live status by {f.statusBy}</p>}
      <span className="mt-4 inline-flex items-center gap-1.5 text-[14px] font-semibold text-navy group-hover:text-red">Flight details <Icon name="arrowRight" size={16} /></span>
    </Card>
  );
}

export default async function TrackFlightPage({ params, searchParams }: PageProps<'/track/flight/[no]'>) {
  await connection(); // "today" and statuses are time-based
  const { no: raw } = await params;
  const sp = await searchParams;
  const input = decodeURIComponent(raw);
  const p = parseFlightNo(input);
  if (!p.ok) return <TrackError input={input} error={p.error} code="invalid_format" tab="flight" />;

  const dateParam = typeof sp.date === 'string' && isDateStr(sp.date) ? sp.date : undefined;
  const r = await source.findFlightsByNumber(p.compact, dateParam);
  const flights = r?.flights ?? [];
  const date = r?.date ?? dateParam ?? siteToday();
  const today = date === siteToday();

  return (
    <>
      {flights.length > 0 && <SaveRecent item={{ ref: p.compact, kind: 'flight', note: `${flights[0].airline.name} · ${fmtDate(date)}` }} />}
      <PageHero
        eyebrow="Flight lookup"
        title={<span className="board tracking-[.04em]">{p.display}</span>}
        intro={flights.length ? <>{flights.length === 1 ? '1 flight' : `${flights.length} flights`} found for <span className="font-semibold text-white">{fmtDate(date, { year: true })}</span>{today ? ' (today)' : capabilities.mode === 'live' ? ', the nearest date with Links cargo' : ', the nearest operating day'}. {capabilities.mode === 'live' ? `Times in ${siteTzLabel()} when known.` : `Times are ${siteTzLabel()}.`}</> : 'Cargo flights at the Links gateways.'}
        crumbs={[{ label: 'Home', href: '/' }, { label: 'Track', href: '/track' }, { label: p.display }]}
      >
        <TrackBox variant="hero" defaultTab="flight" initialValue={p.display} className="max-w-2xl" />
      </PageHero>

      <Container className="py-10 sm:py-12">
        {flights.length ? (
          <>
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">{flights.map(f => <FlightCard key={f.id} f={f} />)}</div>
            <p className="mt-6 text-[13px] text-mute">Looking for another day? Open the <Link href="/flights" className="font-semibold text-navy hover:text-red">flight board</Link> and pick a date.</p>
          </>
        ) : (
          <EmptyState icon="plane" title={`No flight ${p.display} found`} body={dateParam ? `Nothing on ${fmtDate(dateParam, { year: true })} at Links gateways.` : capabilities.mode === 'live' ? 'No Links air imports are recorded on this flight. Check the number, or browse the board.' : 'There is no such flight at our gateways within three days of today. Check the number, or browse the board.'}
            action={<div className="flex flex-wrap justify-center gap-3"><ButtonLink href="/flights" variant="red" icon="arrowRight">Open the flight board</ButtonLink><ButtonLink href="/track" variant="outline">Track another number</ButtonLink></div>} />
        )}
      </Container>
    </>
  );
}
