import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { connection } from 'next/server';
import type { Operator } from '@/lib/types';
import { capabilities, source } from '@/lib/source';
import { airportCity } from '@/lib/gateways';
import { siteTzLabel } from '@/lib/site';
import { ArrowLink, Badge, ButtonLink, Card, Container, PageHero, Section } from '@/components/ui';
import { FlightBoard } from '@/components/FlightBoard';
import { TrackBox } from '@/components/TrackBox';
import { Icon } from '@/components/icons';
import { OperatorAvatar } from '@/components/operators/OperatorAvatar';
import { OperatorCard } from '@/components/operators/OperatorCard';
import { CATEGORY_ICON, trackHref } from '@/components/operators/meta';

export async function generateMetadata({ params }: PageProps<'/operators/[slug]'>): Promise<Metadata> {
  const { slug } = await params;
  const op = await source.getOperator(decodeURIComponent(slug));
  if (!op) return { title: 'Operator not found' };
  return { title: op.name, description: `${op.name}: ${op.category} at ${op.gateways.join(', ') || 'Links gateways'}. ${op.description}`.slice(0, 200) };
}

export default async function OperatorPage({ params }: PageProps<'/operators/[slug]'>) {
  const { slug } = await params;
  const op = await source.getOperator(decodeURIComponent(slug));
  if (!op) notFound();
  const airline = op.category === 'Airline' && !!op.iata;
  if (airline) await connection(); // today's flights depend on the current time

  const [arr, dep, related] = await Promise.all([
    airline ? source.listFlights({ dir: 'arr', airline: op.iata, pageSize: 12 }) : null,
    airline && capabilities.departures ? source.listFlights({ dir: 'dep', airline: op.iata, pageSize: 12 }) : null,
    source.listOperators({ category: op.category, pageSize: 6 }),
  ]);
  const more = related.rows.filter(r => r.slug !== op.slug).slice(0, 4);
  const hasContact = !!(op.phone || op.email || op.website);

  return (
    <>
      <PageHero
        crumbs={[{ label: 'Home', href: '/' }, { label: 'Operators', href: '/operators' }, { label: op.name }]}
        eyebrow={op.category}
        title={
          <span className="flex items-center gap-4">
            <OperatorAvatar name={op.name} iata={op.iata} size="lg" />
            <span className="min-w-0">{op.name}</span>
          </span>
        }
      >
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="darkGlass" icon={CATEGORY_ICON[op.category]}>{op.category}</Badge>
          {op.gateways.map(g => <Badge key={g} tone="darkGlass" title={airportCity(g)}>{g}</Badge>)}
          {op.fictional && <span className="text-[12px] text-pale underline decoration-dotted underline-offset-2" title="Invented placeholder entry for demonstration">Sample entry</span>}
        </div>
      </PageHero>

      <Container className="grid gap-6 py-10 sm:py-12 lg:grid-cols-[1.4fr_1fr]">
        <div className="flex min-w-0 flex-col gap-6">
          <Card title="About">
            <p className="text-[15px] leading-relaxed text-ink">{op.description}</p>
            {op.services && op.services.length > 0 && (
              <ul className="mt-4 flex flex-wrap gap-2" aria-label="Services">
                {op.services.map(s => <li key={s} className="rounded-lg bg-ice px-2.5 py-1 text-[13px] font-medium text-navy">{s}</li>)}
              </ul>
            )}
            {op.shipments != null && (
              <p className="mt-4 rounded-xl bg-ice px-3.5 py-2.5 text-[14px] text-ink"><span className="num text-[18px] font-semibold">{op.shipments.toLocaleString('en-GB')}</span> Links {op.shipments === 1 ? 'shipment' : 'shipments'} in the last 12 months</p>
            )}
            <dl className="mt-5 grid gap-4 border-t border-line pt-4 sm:grid-cols-2">
              <div>
                <dt className="lbl">Location</dt>
                <dd className="mt-1 flex items-start gap-1.5 text-[14px] text-ink"><Icon name="pin" size={15} className="mt-0.5 shrink-0 text-mute" />{op.location}</dd>
              </div>
              <div>
                <dt className="lbl">Gateways</dt>
                <dd className="mt-1 text-[14px] text-ink">{op.gateways.length ? op.gateways.map(g => airportCity(g)).join(', ') : 'All gateways'}</dd>
              </div>
            </dl>
          </Card>

          {airline && <AirlineFlights op={op} arr={arr!.rows} dep={dep?.rows ?? []} />}
        </div>

        <aside className="flex min-w-0 flex-col gap-6">
          {airline ? (
            <>
              <Card title="Airline codes">
                <dl className="grid grid-cols-2 gap-4">
                  <div><dt className="lbl">IATA code</dt><dd className="board mt-1 text-[32px] font-bold leading-none tracking-[.06em] text-navy">{op.iata}</dd></div>
                  <div><dt className="lbl">AWB prefix</dt><dd className="num mt-1 text-[32px] font-semibold leading-none text-ink">{op.prefix}</dd></div>
                </dl>
                <p className="mt-4 text-[13px] text-mute">Airlines do not publish a cargo contact here. Ask your Links import desk, or look up a waybill below.</p>
              </Card>
              <div>
                <h2 className="lbl mb-2">Track an {op.name} air waybill</h2>
                <TrackBox initialValue={`${op.prefix}-`} />
                <p className="mt-2 text-[13px] text-mute">Waybills for this airline start with <span className="num font-semibold text-ink">{op.prefix}</span>. <a className="font-semibold text-navy hover:text-red" href={trackHref(op.prefix!)}>Open the track page</a>.</p>
              </div>
            </>
          ) : (
            <Card title="Contact">
              {hasContact ? (
                <ul className="flex flex-col gap-3 text-[14.5px]">
                  {op.phone && <li><a href={`tel:${op.phone.replace(/[^\d+]/g, '')}`} className="flex items-center gap-2.5 font-semibold text-navy hover:text-red"><Icon name="phone" size={17} className="text-mute" /><span className="num text-[16px]">{op.phone}</span></a></li>}
                  {op.email && <li><a href={`mailto:${op.email}`} className="flex items-center gap-2.5 break-all font-semibold text-navy hover:text-red"><Icon name="mail" size={17} className="shrink-0 text-mute" />{op.email}</a></li>}
                  {op.website && <li><a href={op.website} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2.5 break-all font-semibold text-navy hover:text-red"><Icon name="globe" size={17} className="shrink-0 text-mute" />{op.website.replace(/^https?:\/\//, '')}<Icon name="external" size={13} className="shrink-0" /></a></li>}
                </ul>
              ) : (
                <p className="text-[14px] text-mute">No public contact details for this entry.</p>
              )}
              {op.fictional && <p className="mt-4 border-t border-line pt-3 text-[12.5px] text-mute">Sample entry: names and contact details are invented placeholders, not a real company.</p>}
            </Card>
          )}
          <Card className="bg-ice">
            <h3 className="text-[16px] font-bold text-ink">Need help with a shipment?</h3>
            <p className="mt-1.5 text-[14px] text-mute">The Links import desk coordinates with handlers, brokers and carriers for you.</p>
            <ButtonLink href="/contact" variant="navy" icon="arrowRight" className="mt-4">Contact the import desk</ButtonLink>
          </Card>
        </aside>
      </Container>

      {more.length > 0 && (
        <Section tone="white" eyebrow="Directory" title={`More ${op.category.toLowerCase()} entries`} action={<ArrowLink href={`/operators?category=${encodeURIComponent(op.category)}`}>All in this category</ArrowLink>}>
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {more.map(r => <li key={r.slug} className="min-w-0"><OperatorCard op={r} /></li>)}
          </ul>
        </Section>
      )}
    </>
  );
}

function AirlineFlights({ op, arr, dep }: { op: Operator; arr: import('@/lib/types').FlightRow[]; dep: import('@/lib/types').FlightRow[] }) {
  if (capabilities.mode === 'live') {
    return (
      <section aria-labelledby="flights-h">
        <h2 id="flights-h" className="font-display text-[22px] font-bold text-ink">Latest {op.name} flights with Links cargo</h2>
        <p className="mt-1 text-[14px] text-mute">Flights into Links gateways that carried Links shipments. Dates come from Links shipment records; times show when known. Select a flight number for details.</p>
        {arr.length === 0 ? <p className="mt-4 rounded-2xl border border-dashed border-pale bg-white px-5 py-8 text-center text-[14px] text-mute">No recent {op.name} flights with Links cargo.</p> : (
          <div className="mt-4"><FlightBoard rows={arr} dir="arr" showGateway showLoad={false} caption={`${op.name} flights with Links cargo`} /></div>
        )}
      </section>
    );
  }
  return (
    <section aria-labelledby="flights-h">
      <h2 id="flights-h" className="font-display text-[22px] font-bold text-ink">Today’s {op.name} flights</h2>
      <p className="mt-1 text-[14px] text-mute">Cargo flights at the Links gateways, times in {siteTzLabel()}. Select a flight number for details.</p>
      {arr.length === 0 && dep.length === 0 && <p className="mt-4 rounded-2xl border border-dashed border-pale bg-white px-5 py-8 text-center text-[14px] text-mute">No {op.name} cargo flights on today’s board.</p>}
      {arr.length > 0 && (
        <div className="mt-4">
          <h3 className="lbl mb-2">Arrivals</h3>
          <FlightBoard rows={arr} dir="arr" showGateway showLoad={false} caption={`${op.name} arrivals today`} />
        </div>
      )}
      {dep.length > 0 && (
        <div className="mt-5">
          <h3 className="lbl mb-2">Departures</h3>
          <FlightBoard rows={dep} dir="dep" showGateway showLoad={false} caption={`${op.name} departures today`} />
        </div>
      )}
    </section>
  );
}
