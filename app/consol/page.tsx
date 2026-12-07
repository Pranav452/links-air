import type { Metadata } from 'next';
import Link from 'next/link';
import { connection } from 'next/server';
import { capabilities, source } from '@/lib/source';
import { ButtonLink, Container, EmptyState, PageHero, Section } from '@/components/ui';
import { Icon, type IconName } from '@/components/icons';
import { ConsolCard } from '@/components/consol/ConsolCard';
import { LaneCard } from '@/components/consol/LaneCard';
import { fmtTime } from '@/lib/format';
import { siteTzLabel } from '@/lib/site';

export const metadata: Metadata = { title: 'Consol services', description: 'Links weekly air consolidation services from origins worldwide: origins, routings, departure days and cut-offs.' };

const STEPS: { title: string; body: string; icon: IconName }[] = [
  { title: 'Book', body: 'Send us the cargo details before the cut-off. We confirm space and issue the house bill.', icon: 'calendar' },
  { title: 'Deliver to origin', body: 'Hand the cargo to our origin warehouse or let us collect it.', icon: 'pickup' },
  { title: 'Consolidate', body: 'Houses from many shippers are built into one master air waybill.', icon: 'layers' },
  { title: 'Fly', body: 'Departure on the fixed weekday, direct or through a hub.', icon: 'plane' },
  { title: 'Deconsolidate at destination', body: 'Links breaks the consol down at the gateway, clears customs and delivers.', icon: 'warehouse' },
];

export default async function ConsolPage({ searchParams }: PageProps<'/consol'>) {
  await connection(); // next departures and countdowns depend on today
  const sp = await searchParams;
  const raw = typeof sp.origin === 'string' ? sp.origin.toUpperCase() : '';
  const data = await source.listConsol(raw || undefined);
  const active = data.origins.some(o => o.iata === raw) ? raw : '';
  const services = active === raw ? data.services : [];
  const lanesMode = capabilities.consol === 'lanes';
  const lanes = data.lanes ?? [];
  const days = data.windowDays ?? 90;
  const total = data.origins.reduce((n, o) => n + o.count, 0);

  const chip = (on: boolean) => `inline-flex h-10 shrink-0 items-center gap-2 whitespace-nowrap rounded-xl border px-3.5 text-[14px] font-semibold transition ${on ? 'border-navy bg-navy text-white' : 'border-line bg-white text-ink hover:border-navy hover:text-navy'}`;
  const count = (on: boolean) => `num rounded-md px-1.5 text-[12px] ${on ? 'bg-white/20' : 'bg-ice text-mute'}`;

  return (
    <>
      <PageHero eyebrow={lanesMode ? 'Air import lanes' : 'Consol'} title={lanesMode ? 'Links air import lanes' : 'Weekly consol services'} intro={lanesMode ? `Real Links air-import lanes over the last ${days} days: each origin to gateway route, the airlines used, shipments, consols, weight, the weekdays flights were seen and the last and next flight date.` : 'Fixed departure days, cut-offs and transit times for every Links consolidation from origins worldwide into our destination airports.'} crumbs={[{ label: 'Home', href: '/' }, { label: 'Consol' }]}>
        <ul className="flex flex-wrap gap-2 text-[13px]">
          {(lanesMode ? [`${total} lanes`, `${data.origins.length} origins`, `Last ${days} days`] : [`${total} weekly services`, `${data.origins.length} origins`, 'Cut-offs in origin local time']).map(t => (
            <li key={t} className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-pale"><Icon name="check" size={14} className="text-redl" />{t}</li>
          ))}
        </ul>
      </PageHero>

      <Section tone="none" className="!pb-8">
        <nav aria-label="Filter by origin" className="scroll-x -mx-4 px-4 sm:mx-0 sm:px-0">
          <ul className="flex gap-2 pb-1">
            <li><Link href="/consol" replace scroll={false} aria-current={!active ? 'page' : undefined} className={chip(!active)}>All origins<span className={count(!active)}>{total}</span></Link></li>
            {data.origins.map(o => {
              const on = o.iata === active;
              return (
                <li key={o.iata}>
                  <Link href={`/consol?origin=${o.iata}`} replace scroll={false} aria-current={on ? 'page' : undefined} title={`${o.city}, ${o.country}`} className={chip(on)}>
                    <span className="board tracking-[.06em]">{o.iata}</span><span className={`hidden sm:inline ${on ? 'text-pale' : 'text-mute'} font-normal`}>{o.city}</span><span className={count(on)}>{o.count}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
        {lanesMode ? <p className="mt-4 text-[13px] text-mute">Lanes are built from Links shipment records, so flight dates are calendar dates without a time. Counts only; no waybill numbers are listed. Updated {fmtTime(data.updatedAt)} {siteTzLabel()}.</p> : <p className="mt-4 text-[13px] text-mute">Departure dates are origin local dates. Countdowns use your device clock; schedule updated {fmtTime(data.updatedAt)} {siteTzLabel()}.</p>}

        <div className="mt-6">
          {lanesMode ? (
            lanes.length ? <div className="grid gap-5 lg:grid-cols-2">{lanes.map(l => <LaneCard key={l.id} lane={l} windowDays={days} />)}</div>
            : <EmptyState icon="plane" title="No lane from that origin" body={`Links has not brought in air imports from there in the last ${days} days.`} action={<ButtonLink href="/consol" variant="outline">Show all origins</ButtonLink>} />
          ) : services.length ? (
            <div className="grid gap-5 lg:grid-cols-2">{services.map(s => <ConsolCard key={s.id} s={s} />)}</div>
          ) : (
            <EmptyState icon="plane" title="No service from that origin" body="We do not run a weekly consol from there yet. Ask the import desk about an ad-hoc routing." action={<ButtonLink href="/consol" variant="outline">Show all origins</ButtonLink>} />
          )}
        </div>
      </Section>

      <Section tone="deep" eyebrow="How consol works" title="One master waybill, many shippers" intro="Sharing a flight keeps rates low and gives every shipper the tracking of a full airline booking.">
        <ol className="relative grid gap-6 md:grid-cols-5 md:gap-4">
          <span className="absolute left-[22px] top-2 bottom-2 w-px bg-white/15 md:hidden" aria-hidden />
          <span className="absolute left-6 right-6 top-[22px] hidden h-px bg-gradient-to-r from-red via-white/25 to-white/10 md:block" aria-hidden />
          {STEPS.map((s, i) => (
            <li key={s.title} className="relative flex gap-4 md:flex-col md:gap-0">
              <span className={`relative z-10 grid h-11 w-11 shrink-0 place-items-center rounded-full ring-4 ring-deep ${i === 0 ? 'bg-red text-white' : 'bg-navy text-white'}`}><Icon name={s.icon} size={20} /></span>
              <div className="md:mt-4">
                <div className="board text-[13px] font-semibold tracking-[.14em] text-pale/70">STEP {i + 1}</div>
                <h3 className="mt-0.5 text-[16px] font-bold text-white">{s.title}</h3>
                <p className="mt-1 text-[13.5px] leading-relaxed text-pale">{s.body}</p>
              </div>
            </li>
          ))}
        </ol>
      </Section>

      <section className="py-12 sm:py-16">
        <Container>
          <div className="flex flex-col items-start justify-between gap-5 rounded-3xl border border-line bg-white p-6 shadow-[0_4px_18px_rgba(22,28,70,.06)] sm:flex-row sm:items-center sm:p-8">
            <div>
              <h2 className="font-display text-[24px] font-bold text-ink sm:text-[28px]">Need a routing that is not listed?</h2>
              <p className="mt-1.5 max-w-xl text-[15px] text-mute">Tell the import desk the origin, weight and ready date. We will come back with a routing, a cut-off and a rate.</p>
            </div>
            <div className="flex flex-col gap-3 sm:flex-row"><ButtonLink href="/contact" variant="red" icon="arrowRight">Contact the import desk</ButtonLink><ButtonLink href="/track" variant="outline">Track a consol</ButtonLink></div>
          </div>
        </Container>
      </section>
    </>
  );
}
