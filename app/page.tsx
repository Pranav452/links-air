import Link from 'next/link';
import { connection } from 'next/server';
import type { ConsolService, SourceCapabilities, Stats } from '@/lib/types';
import { capabilities, source } from '@/lib/source';
import { siteTzLabel } from '@/lib/site';
import { fmtDate, fmtNum, fmtTime } from '@/lib/format';
import { WEEKDAY_SHORT } from '@/lib/time';
import { ArrowLink, Badge, ButtonLink, Card, Container, EmptyState, PageHero, Section } from '@/components/ui';
import { FlightBoard } from '@/components/FlightBoard';
import { LaneCard } from '@/components/consol/LaneCard';
import { TrackBox } from '@/components/TrackBox';
import { Icon, type IconName } from '@/components/icons';

export default async function HomePage() {
  await connection(); // board and KPIs depend on the current time
  const [stats, next, consol, carriers, gateways] = await Promise.all([
    source.getStats(),
    source.listFlights({ dir: 'arr', upcoming: true, pageSize: 6 }),
    source.listConsol(),
    source.listOperators({ category: 'Airline', pageSize: 40 }),
    source.listGateways(),
  ]);
  const shownGateways = gateways.slice(0, 10);
  const featured = ['lhr-qr-doh', 'hkg-cx-direct', 'dxb-ek-direct'].map(id => consol.services.find(s => s.id === id)).filter((s): s is ConsolService => !!s);
  const teaser = featured.length === 3 ? featured : consol.services.slice(0, 3);
  const lanesMode = capabilities.consol === 'lanes';
  const allLanes = consol.lanes ?? [];
  const topLanes = [...allLanes].sort((a, b) => b.jobs - a.jobs).slice(0, 3);
  const recent = !!next.window;

  return (
    <>
      <PageHero
        size="lg"
        eyebrow="Links · Air import"
        title={<>Air imports from anywhere,<br className="hidden sm:block" /> <span className="text-redl">visible</span> from first mile to last.</>}
        intro="Links consolidates air freight from origins worldwide into its destination airports, and shows every step on the way: flight, ground handler, customs and delivery."
        aside={<TrackBox variant="hero" />}
      >
        <ul className="flex flex-wrap gap-2 text-[13px]">
          {[
            lanesMode ? `Air imports from ${consol.origins.length} origins` : `Weekly consols from ${consol.origins.length} origins`,
            gateways.length ? `${gateways.length} destination ${gateways.length === 1 ? 'gateway' : 'gateways'}` : 'Links destination airports',
            'Track by air waybill, house bill or flight',
          ].map(t => (
            <li key={t} className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-pale">
              <Icon name="check" size={14} className="text-redl" />{t}
            </li>
          ))}
        </ul>
      </PageHero>

      <KpiStrip stats={stats} caps={capabilities} />

      {/* Next arrivals */}
      <Section
        eyebrow="Live board"
        title={recent ? 'Latest Links arrivals' : lanesMode ? 'Next Links arrivals' : 'Next cargo arrivals'}
        intro={lanesMode
          ? <>{recent ? 'Nothing is due right now, so these are the latest flights that brought Links shipments into our gateways.' : 'Flights due into Links gateways with Links shipments on board.'} Dates come from Links shipment records and times show when known{capabilities.liveStatusBy ? '' : ', in ' + siteTzLabel()}. Updated {fmtTime(stats.updatedAt)}.</>
          : <>Freighter and belly flights due into Links gateways, times in {siteTzLabel()}. Updated {fmtTime(stats.updatedAt)}.</>}
        action={<ArrowLink href="/flights">Full flight board</ArrowLink>}
      >
        {next.rows.length ? (
          <FlightBoard rows={next.rows} dir="arr" variant="dark" showGateway caption={recent ? 'Latest Links arrivals' : 'Next six cargo arrivals'} />
        ) : (
          <EmptyState icon="arrival" title="No more arrivals today" body="Every inbound flight on today’s board has landed. Tomorrow’s schedule is on the flight board." action={<ButtonLink href="/flights" variant="outline" icon="arrowRight">Open the flight board</ButtonLink>} />
        )}
        <p className="mt-3 flex items-center gap-2 text-[13px] text-mute">
          <span className="inline-flex h-5 items-center rounded bg-badbg px-1.5 text-[11px] font-bold text-red">LINKS ×n</span>
          {lanesMode ? 'flights carrying Links consol shipments.' : 'flights carrying Links consol air waybills.'}
          {capabilities.liveStatusBy && <span className="ml-auto text-[12px]">Live status by {capabilities.liveStatusBy}</span>}
        </p>
      </Section>

      {/* Consol services teaser */}
      <Section
        tone="white"
        eyebrow={lanesMode ? 'Air import lanes' : 'Consol services'}
        title={lanesMode ? 'Where Links air imports come from' : 'Weekly consolidations from worldwide origins'}
        intro={lanesMode ? `The busiest origin to gateway lanes of the last ${consol.windowDays ?? 90} days, from Links shipment records.` : 'Fixed departure days and cut-offs, one master air waybill, deconsolidation by Links at the destination gateway.'}
        action={<ArrowLink href="/consol">{lanesMode ? `All ${allLanes.length} lanes` : `All ${consol.services.length} services`}</ArrowLink>}
      >
        <div className="grid gap-4 md:grid-cols-3">
          {lanesMode
            ? topLanes.map(l => <LaneCard key={l.id} lane={l} compact />)
            : teaser.map(s => <ConsolCard key={s.id} s={s} />)}
        </div>
      </Section>

      {/* Gateways */}
      {shownGateways.length > 0 && (
      <Section eyebrow="Gateways" title="Our destination airports, one import desk" intro="Inbound cargo flights scheduled today on the board, by gateway, busiest first.">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {shownGateways.map(g => {
            const s = stats.byGateway.find(x => x.gateway === g.code);
            return (
              <Card key={g.code} href={`/flights?gateway=${g.code}`} className="group flex flex-col">
                <div className="flex items-start justify-between">
                  <span className="board text-[34px] font-bold leading-none tracking-[.06em] text-navy">{g.code}</span>
                  <Icon name="arrowRight" size={18} className="mt-1 text-pale transition group-hover:translate-x-0.5 group-hover:text-red" />
                </div>
                <h3 className="mt-2 text-[15px] font-bold text-ink">{g.city}</h3>
                <p className="mt-1.5 flex-1 text-[13.5px] leading-relaxed text-mute">{g.country}</p>
                <div className="mt-4 flex items-end justify-between border-t border-line pt-3">
                  <div>
                    <div className="num text-[26px] font-semibold leading-none text-ink">{g.inboundToday}</div>
                    <div className="lbl mt-1 !text-[11px]">Inbound today</div>
                  </div>
                  <div className="text-right text-[12px] text-mute">
                    {capabilities.flightKinds && <div><span className="num text-[14px] font-semibold text-ink">{s?.freightersToday ?? 0}</span> freighters</div>}
                    {!!s?.consolToday && <div className="text-red"><span className="num text-[14px] font-semibold">{s.consolToday}</span> with Links consol</div>}
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      </Section>
      )}

      <ConsolJourney />

      {/* Operators teaser */}
      <Section
        tone="white"
        eyebrow="Operators"
        title="Who is who at our gateways"
        intro="Airlines, ground handlers, customs brokers, hauliers and authorities: find the right contact for each step of an import."
        action={<ArrowLink href="/operators">Browse the directory</ArrowLink>}
      >
        <div className="grid gap-8 lg:grid-cols-[.9fr_1.1fr]">
          <div>
            <h3 className="lbl">By category</h3>
            <ul className="mt-3 flex flex-wrap gap-2">
              {carriers.categories.map(c => (
                <li key={c.name}>
                  <Link href={`/operators?category=${encodeURIComponent(c.name)}`} className="inline-flex h-10 items-center gap-2 rounded-xl border border-line bg-white px-3.5 text-[14px] font-semibold text-ink transition hover:border-navy hover:text-navy">
                    {c.name}<span className="num rounded-md bg-ice px-1.5 text-[12px] text-mute">{c.count}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h3 className="lbl">Carriers on the board</h3>
            <ul className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
              {carriers.rows.slice(0, 12).map(a => (
                <li key={a.slug}>
                  <Link href={`/operators/${a.slug}`} title={a.name} className="flex items-center gap-2.5 rounded-xl border border-line px-3 py-2.5 transition hover:border-navy">
                    <span className="board grid h-9 w-11 shrink-0 place-items-center rounded-lg bg-deep text-[15px] font-bold tracking-[.06em] text-white">{a.iata}</span>
                    <span className="min-w-0">
                      <span className="block truncate text-[13.5px] font-semibold text-ink">{a.name}</span>
                      <span className="num block text-[12px] text-mute">AWB {a.prefix}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </Section>

      {/* Contact CTA */}
      <section className="py-12 sm:py-16">
        <Container>
          <div className="on-dark relative overflow-hidden rounded-3xl bg-navy px-6 py-10 text-white sm:px-10 sm:py-12">
            <div className="absolute inset-y-0 right-0 w-1/2 bg-[radial-gradient(circle_at_80%_30%,rgba(240,98,92,.35),transparent_60%)]" aria-hidden />
            <div className="absolute left-0 top-0 h-full w-1.5 bg-red" aria-hidden />
            <div className="relative grid items-center gap-8 lg:grid-cols-[1fr_auto]">
              <div>
                <div className="eyebrow on-dark">Talk to the import desk</div>
                <h2 className="mt-2 font-display text-[28px] font-bold leading-tight sm:text-[36px]">Moving cargo with Links next week?</h2>
                <p className="mt-3 max-w-xl text-[15.5px] leading-relaxed text-pale">Send us the origin, weight and ready date. The Links import desk will come back with a routing, a cut-off and a rate.</p>
              </div>
              <div className="flex flex-col gap-3 sm:flex-row lg:justify-end">
                <ButtonLink href="/contact" variant="red" icon="arrowRight">Contact the import desk</ButtonLink>
                <ButtonLink href="/consol" variant="ghostDark">See consol schedule</ButtonLink>
              </div>
            </div>
          </div>
        </Container>
      </section>
    </>
  );
}

/* ───────── sections ───────── */

function KpiStrip({ stats, caps }: { stats: Stats; caps: SourceCapabilities }) {
  type Tile = { label: string; value: string; unit?: string; sub: string; icon: IconName; accent?: boolean };
  const tiles: Tile[] = [
    { label: 'Inbound cargo flights today', value: fmtNum(stats.inboundToday), sub: caps.flightKinds ? `${stats.freightersToday} freighters · ${stats.bellyToday} belly` : `${stats.landedToday} already landed`, icon: 'arrival', accent: true },
    { label: 'Links consol flights this week', value: fmtNum(stats.consolFlightsWeek), sub: `${stats.consolMawbsWeek} consol air waybills`, icon: 'layers' },
    { label: caps.mode === 'live' ? 'Links cargo this week' : 'Inbound cargo this week', value: fmtNum(stats.tonnesWeek, caps.mode === 'live' && stats.tonnesWeek < 10 ? 1 : 0), unit: 't', sub: `${fmtNum(stats.consolTonnesWeek, 1)} t in Links consols`, icon: 'box' },
  ];
  if (stats.onTimePct != null) tiles.push({ label: 'On-time arrivals', value: String(stats.onTimePct), unit: '%', sub: 'Last 24 h, within 15 min', icon: 'clock' });
  return (
    <Container className="relative z-10 -mt-12 sm:-mt-14">
      <ul className={`grid grid-cols-2 gap-3 sm:gap-4 ${tiles.length === 3 ? 'lg:grid-cols-3' : 'lg:grid-cols-4'}`}>
        {tiles.map((t, i) => (
          <li key={t.label} className="rise rounded-2xl border border-line bg-white p-4 shadow-[0_10px_30px_rgba(22,28,70,.10)] sm:p-5" style={{ animationDelay: `${120 + i * 70}ms` }}>
            <div className="flex items-start justify-between gap-2">
              <span className="lbl !text-[11px] leading-snug sm:!text-[12px]">{t.label}</span>
              <Icon name={t.icon} size={18} className={t.accent ? 'text-red' : 'text-peri'} />
            </div>
            <div className="mt-3 flex items-baseline gap-1">
              <span className="num text-[30px] font-semibold leading-none text-ink sm:text-[38px]">{t.value}</span>
              {t.unit && <span className="num text-[18px] font-semibold text-mute">{t.unit}</span>}
            </div>
            <div className="mt-3 flex items-center gap-2">
              <span className={`h-[3px] w-7 shrink-0 rounded-full ${t.accent ? 'bg-red' : 'bg-navy'}`} aria-hidden />
              <span className="text-[12px] leading-snug text-mute">{t.sub}</span>
            </div>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-right text-[11.5px] text-mute">Week {fmtDate(stats.weekStart, { weekday: false })} – {fmtDate(stats.weekEnd, { weekday: false })} · times in {siteTzLabel()}</p>
    </Container>
  );
}

function ConsolCard({ s }: { s: ConsolService }) {
  const nextDep = s.nextDepartures[0];
  return (
    <Card href={`/consol?origin=${s.origin.iata}`} className="group flex flex-col">
      <div className="flex items-center justify-between gap-3">
        <span className="lbl">{s.origin.city}, {s.origin.country}</span>
        <Badge tone="mist">{s.carrier.code} · {s.carrier.name}</Badge>
      </div>
      <div className="board mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-[28px] font-bold leading-none tracking-[.05em] text-ink">
        <span>{s.origin.iata}</span>
        {s.via && <><Icon name="arrowRight" size={18} className="text-pale" /><span className="text-[20px] text-mute">{s.via.iata}</span></>}
        <Icon name="arrowRight" size={18} className="text-red" />
        <span className="text-navy">{s.destinations.join(' / ')}</span>
      </div>
      <ul className="mt-4 flex gap-1" aria-label={`Departs ${s.weekdayLabel}`}>
        {WEEKDAY_SHORT.map((d, i) => {
          const on = s.weekdays.includes(i + 1);
          return <li key={d} className={`board grid h-7 flex-1 place-items-center rounded-md text-[12px] font-semibold uppercase ${on ? 'bg-navy text-white' : 'bg-ice text-pale'}`}>{d.slice(0, 2)}</li>;
        })}
      </ul>
      <dl className="mt-4 grid flex-1 grid-cols-2 gap-3 border-t border-line pt-4 text-[13px]">
        <div><dt className="lbl !text-[11px]">Next departure</dt><dd className="mt-0.5 font-semibold text-ink">{nextDep ? fmtDate(nextDep.date) : '—'}</dd></div>
        <div><dt className="lbl !text-[11px]">Transit</dt><dd className="mt-0.5 font-semibold text-ink">{s.transitDays} days</dd></div>
        <div className="col-span-2"><dt className="lbl !text-[11px]">Cut-off</dt><dd className="mt-0.5 text-mute">{s.cutoff.label}</dd></div>
      </dl>
      <span className="mt-4 inline-flex items-center gap-1.5 text-[14px] font-semibold text-navy group-hover:text-red">Service details <Icon name="arrowRight" size={16} /></span>
    </Card>
  );
}

const STEPS: { title: string; body: string; icon: IconName; codes: string[] }[] = [
  { title: 'Origin pickup', body: 'Our origin team collects from the shipper and books the house bill.', icon: 'pickup', codes: ['BKD'] },
  { title: 'Consolidation', body: 'Houses from many shippers are built into one master air waybill and screened.', icon: 'layers', codes: ['RCS', 'MAN'] },
  { title: 'Flight', body: 'Direct, or through a Gulf or Istanbul hub, on contracted capacity.', icon: 'plane', codes: ['DEP', 'ARR'] },
  { title: 'Gateway handling', body: 'The gateway handler breaks down the ULDs and checks in every house.', icon: 'warehouse', codes: ['RCF', 'NFD'] },
  { title: 'Customs', body: 'Import declarations are lodged, duties and VAT settled, goods released.', icon: 'shield', codes: ['AWD', 'CCD'] },
  { title: 'Delivery', body: 'Trucked to the consignee, with proof of delivery.', icon: 'truck', codes: ['DLV'] },
];

function ConsolJourney() {
  return (
    <Section tone="deep" eyebrow="How a consol moves" title="Six steps from shipper to consignee" intro="The same milestones you see when you track a Links air waybill or house bill, in IATA cargo message codes.">
      <ol className="relative grid gap-6 md:grid-cols-3 lg:grid-cols-6 lg:gap-4">
        <span className="absolute left-[22px] top-2 bottom-2 w-px bg-white/15 md:hidden" aria-hidden />
        <span className="absolute left-6 right-6 top-[22px] hidden h-px bg-gradient-to-r from-red via-white/25 to-white/10 lg:block" aria-hidden />
        {STEPS.map((s, i) => (
          <li key={s.title} className="relative flex gap-4 md:flex-col md:gap-0">
            <span className={`relative z-10 grid h-11 w-11 shrink-0 place-items-center rounded-full ring-4 ring-deep ${i === 0 ? 'bg-red text-white' : 'bg-navy text-white'}`}>
              <Icon name={s.icon} size={20} />
            </span>
            <div className="md:mt-4">
              <div className="board text-[13px] font-semibold tracking-[.14em] text-pale/70">STEP {i + 1}</div>
              <h3 className="mt-0.5 text-[16px] font-bold text-white">{s.title}</h3>
              <p className="mt-1 text-[13.5px] leading-relaxed text-pale">{s.body}</p>
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {s.codes.map(c => <span key={c} className="board rounded bg-white/10 px-1.5 py-0.5 text-[12px] font-semibold tracking-[.1em] text-white">{c}</span>)}
              </div>
            </div>
          </li>
        ))}
      </ol>
    </Section>
  );
}
