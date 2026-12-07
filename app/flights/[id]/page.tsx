import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { connection } from 'next/server';
import Link from 'next/link';
import { cache } from 'react';
import { source } from '@/lib/source';
import { airportCity } from '@/lib/gateways';
import { siteTzLabel } from '@/lib/site';
import { fmtDate, fmtKg, fmtNum, fmtTonnes } from '@/lib/format';
import { ArrowLink, Badge, ButtonLink, Card, Container, Notice, PageHero, Section, StatusPill } from '@/components/ui';
import { Icon } from '@/components/icons';
import { AirlineBadge, KindTag } from '@/components/flights/atoms';
import { FlightTimeline, RouteGraphic, ScheduleTable, durLabel } from '@/components/flights/Detail';
import { sanitizeBack } from '@/components/flights/key';

const getFlight = cache((id: string) => source.getFlight(id));
const decode = (id: string) => { try { return decodeURIComponent(id); } catch { return id; } };

export async function generateMetadata({ params }: PageProps<'/flights/[id]'>): Promise<Metadata> {
  await connection();
  const { id } = await params;
  const data = await getFlight(decode(id));
  if (!data) return { title: 'Flight not found' };
  const f = data.flight;
  const arr = f.direction === 'arr';
  return {
    title: `Flight ${f.flightNo} · ${f.airline.name}`,
    description: `${f.airline.name} ${f.flightNo} ${arr ? `from ${f.otherEnd.city} to ${f.gateway}` : `from ${f.gateway} to ${f.otherEnd.city}`} on ${fmtDate(f.sched, { year: true })}: status ${f.status}${f.handler ? `, handler ${f.handler}` : ''}.`,
  };
}

export default async function FlightDetailPage({ params, searchParams }: PageProps<'/flights/[id]'>) {
  await connection();
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const data = await getFlight(decode(id));
  if (!data) notFound();
  const { flight: f, consol } = data;

  const arr = f.direction === 'arr';
  const gatewayName = airportCity(f.gateway);
  const rawBack = Array.isArray(sp.back) ? sp.back[0] : sp.back;
  const back = sanitizeBack(rawBack) || `dir=${f.direction}&gateway=${f.gateway}&date=${f.sched.slice(0, 10)}`;
  const boardHref = `/flights?${back}`;
  const dead = f.status === 'Cancelled', diverted = f.status === 'Diverted';

  const L = f.links;
  // Only facts the source knows: live ERP data has no aircraft, type, handler or block time (unless a flight-status API adds some).
  const facts: { label: string; value: React.ReactNode }[] = [
    { label: 'Airline', value: <>{f.airline.name}{f.airline.prefix && <span className="num ml-1.5 text-mute">AWB {f.airline.prefix}</span>}</> },
    ...(f.aircraft ? [{ label: 'Aircraft', value: f.aircraft }] : []),
    ...(f.kind !== 'unknown' ? [{ label: 'Type', value: <><KindTag kind={f.kind} className="!text-[14px] !normal-case !tracking-normal !text-ink" /><span className="block text-[12.5px] font-normal text-mute">{f.kind === 'freighter' ? 'Dedicated cargo aircraft' : 'Cargo in the hold of a passenger flight'}</span></> }] : []),
    ...(f.handler ? [{ label: 'Ground handler', value: f.handler }] : []),
    { label: arr ? 'Gateway' : 'Departure airport', value: <>{gatewayName} <span className="num text-mute">({f.gateway})</span></> },
    ...(f.cargoOrigin ? [{ label: 'Links cargo from', value: <>{f.cargoOrigin.city} <span className="num text-mute">({f.cargoOrigin.iata})</span></> }] : []),
    ...(f.stand ? [{ label: 'Stand', value: <span className="num">{f.stand}</span> }] : []),
    L
      ? { label: 'Links cargo', value: <>{fmtKg(L.weightKg)} <span className="text-mute">· {fmtNum(L.pieces)} {L.pieces === 1 ? 'piece' : 'pieces'}</span></> }
      : { label: 'Cargo load', value: <>{fmtKg(f.cargoKg)} <span className="text-mute">· {fmtTonnes(f.cargoKg)}</span></> },
    ...(f.durationMin > 0 ? [{ label: 'Block time', value: durLabel(f.durationMin) }] : []),
  ];
  const introBits = [
    f.airline.name,
    `${arr ? 'arrival into' : 'departure from'} ${gatewayName}`,
    fmtDate(f.sched, { year: true }),
    f.kind === 'freighter' ? 'freighter' : f.kind === 'belly' ? 'passenger belly' : null,
    f.aircraft || null,
  ].filter(Boolean);

  return (
    <>
      <PageHero
        crumbs={[{ label: 'Home', href: '/' }, { label: 'Flights', href: boardHref }, { label: f.flightNo }]}
        title={
          <span className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <AirlineBadge code={f.airline.code} size="lg" className="!bg-white !text-deep" />
            <span className="board tracking-[.03em]">{f.flightNo}</span>
            <StatusPill status={f.status} className="!h-9 !px-4 !text-[15px] align-middle" />
          </span>
        }
        intro={<>{introBits.join(' · ')}</>}
      >
        <RouteGraphic f={f} gatewayName={gatewayName} now={Date.now()} />
        <div className="mt-5 flex flex-wrap items-center gap-3">
          <ButtonLink href={boardHref} variant="ghostDark" className="!h-10 !px-4 !text-[14px]">
            <Icon name="arrowLeft" size={16} />Back to {arr ? 'arrivals' : 'departures'}
          </ButtonLink>
          {f.consolCount > 0 && <Badge tone="red" icon="layers" className="!h-8 !px-3 !text-[13px]">{f.consolCount} Links consol on board</Badge>}
        </div>
      </PageHero>

      <Section className="!pt-8 sm:!pt-10">
        {(dead || diverted) && (
          <Notice tone={dead ? 'bad' : 'warn'} className="mb-5">
            <strong>{dead ? 'This flight is cancelled.' : 'This flight was diverted.'}</strong>{f.remark ? ` ${f.remark}.` : ''} Cargo will be re-booked by the airline; Links will update affected consol shipments.
          </Notice>
        )}
        <div className="grid gap-5 lg:grid-cols-[1.1fr_.9fr]">
          <div className="grid gap-5">
            <Card title={f.timeKnown ? 'Times at the gateway' : 'Dates at the gateway'} right={<span className="text-[12.5px] text-mute">{f.statusBy ? `Live status by ${f.statusBy} · ` : ''}{siteTzLabel()}</span>}>
              <ScheduleTable f={f} />
              {!f.timeKnown && L && <p className="mt-4 border-t border-line pt-3 text-[12.5px] text-mute">Dates come from Links shipment records. Flight times are shown once they are known.</p>}
            </Card>
            <Card title="Flight details">
              <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
                {facts.map(x => (
                  <div key={x.label} className="min-w-0">
                    <dt className="lbl !text-[11px]">{x.label}</dt>
                    <dd className="mt-0.5 text-[14.5px] font-semibold text-ink">{x.value}</dd>
                  </div>
                ))}
              </dl>
            </Card>
          </div>
          <Card title="Flight progress" right={<span className="text-[12.5px] text-mute">{dead ? 'Cancelled' : f.status}</span>}>
            <FlightTimeline f={f} gatewayName={gatewayName} />
          </Card>
        </div>
      </Section>

      <Section tone="white" eyebrow="Links consol" title={L ? 'Links cargo on board' : 'Links consol on board'}
        intro={L ? 'Totals of Links air-import shipments on this flight. Track your own shipment by its air waybill or house bill number.' : arr ? 'Master air waybills consolidated by Links that are loaded on this flight. Open one to follow its house bills through handling, customs and delivery.' : undefined}
        action={<ArrowLink href="/consol">{L ? 'Consol lanes' : 'Consol services'}</ArrowLink>}>
        {L && consol.length === 0 ? (
          <div className="grid gap-5 sm:grid-cols-[1fr_auto] sm:items-center">
            <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              {[
                { label: 'Consol air waybills', value: fmtNum(L.consols) },
                { label: 'Shipments', value: fmtNum(L.shipments) },
                { label: 'Pieces', value: fmtNum(L.pieces) },
                { label: 'Gross weight', value: fmtKg(L.weightKg) },
              ].map(x => (
                <div key={x.label} className="rounded-2xl border border-line bg-ice px-4 py-3.5">
                  <dt className="lbl !text-[11px]">{x.label}</dt>
                  <dd className="num mt-1 text-[24px] font-semibold leading-none text-ink">{x.value}</dd>
                </div>
              ))}
            </dl>
            <ButtonLink href="/track" variant="navy" icon="search">Track a shipment</ButtonLink>
          </div>
        ) : consol.length > 0 ? (
          <div className="scroll-x rounded-2xl border border-line bg-white">
            <table className="w-full min-w-[640px] border-collapse text-[14px]">
              <caption className="sr-only">Links consol shipments on flight {f.flightNo}</caption>
              <thead className="border-b border-line bg-ice">
                <tr>{['Master air waybill', 'Origin', 'Pieces', 'Weight', 'Houses', 'Status', ''].map((h, i) => (
                  <th key={i} scope="col" className={`board whitespace-nowrap px-4 py-2.5 text-[12px] font-semibold uppercase tracking-[.12em] text-mute ${i >= 2 && i <= 4 ? 'text-right' : 'text-left'}`}>{h}</th>
                ))}</tr>
              </thead>
              <tbody>
                {consol.map(s => (
                  <tr key={s.mawb} className="relative border-b border-line last:border-0 hover:bg-ice/70">
                    <td className="px-4 py-3.5"><Link href={`/track/${s.mawb}`} className="num text-[17px] font-semibold tracking-[.03em] text-navy after:absolute after:inset-0 after:content-[''] hover:text-red">{s.mawb}</Link></td>
                    <td className="whitespace-nowrap px-4 py-3.5"><span className="font-semibold text-ink">{s.origin.city}</span> <span className="num text-mute">{s.origin.iata}</span></td>
                    <td className="num px-4 py-3.5 text-right">{fmtNum(s.pieces)}</td>
                    <td className="num whitespace-nowrap px-4 py-3.5 text-right">{fmtKg(s.weightKg)}</td>
                    <td className="num px-4 py-3.5 text-right">{s.houses}</td>
                    <td className="px-4 py-3.5"><StatusPill status={s.status} /></td>
                    <td className="px-4 py-3.5 text-right"><Icon name="arrowRight" size={17} className="text-pale" /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="flex flex-col items-start gap-4 rounded-2xl border border-dashed border-pale bg-ice px-6 py-8 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-mist text-navy"><Icon name="layers" size={20} /></span>
              <p className="max-w-xl text-[14.5px] leading-relaxed text-mute">
                {arr ? 'No Links consol air waybills are booked on this flight.' : 'Links consol shipments are tracked on inbound flights only.'} Track any air waybill or house bill by number, or see the weekly consol services.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <ButtonLink href="/track" variant="navy" icon="search">Track a shipment</ButtonLink>
              <ButtonLink href="/flights?consol=1" variant="outline">Flights with Links consol</ButtonLink>
            </div>
          </div>
        )}
      </Section>
    </>
  );
}
