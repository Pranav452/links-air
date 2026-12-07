import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { connection } from 'next/server';
import { capabilities, source } from '@/lib/source';
import { parseTrackRef } from '@/lib/refs';
import { fmtDate, fmtDateTime, fmtKg, fmtNum, fmtWhen } from '@/lib/format';
import { siteTzLabel } from '@/lib/site';
import type { Party, TrackResponse } from '@/lib/types';
import { Badge, Card, Container, PageHero, StatusPill } from '@/components/ui';
import { TrackBox } from '@/components/TrackBox';
import { Icon } from '@/components/icons';
import { RouteStrip } from '@/components/track/RouteStrip';
import { Timeline } from '@/components/track/Timeline';
import { CopyLink } from '@/components/track/CopyLink';
import { SaveRecent } from '@/components/track/Recent';
import { TrackError } from '@/components/track/TrackError';

export async function generateMetadata({ params }: PageProps<'/track/[ref]'>): Promise<Metadata> {
  const { ref } = await params;
  const r = decodeURIComponent(ref);
  const p = parseTrackRef(r);
  const shown = p.kind === 'invalid' ? r : p.ref;
  return { title: `Track ${shown}`, description: `Status, route and milestones for ${shown} at its destination.` };
}

export default async function TrackResultPage({ params }: PageProps<'/track/[ref]'>) {
  await connection(); // statuses depend on the current time
  const { ref: raw } = await params;
  const ref = decodeURIComponent(raw);

  // Sample house bills have one format ("LNK" + 7 digits) and can be checked up front; live house bills are free-form,
  // so the source decides (11 digits = air waybill, anything else = house bill).
  const parsed = parseTrackRef(ref);
  const freeHawb = capabilities.hawbFormat === 'free';
  if (parsed.kind === 'invalid' && !freeHawb) {
    return <TrackError input={ref} code={parsed.code} error={parsed.error} tab={/^lnk/i.test(ref) ? 'hawb' : 'mawb'} />;
  }
  const r = await source.track(ref);
  if (!r.ok) {
    if (r.code === 'not_found') notFound();
    const tab = parsed.kind === 'hawb' || (freeHawb && !/^[\d\s\-.]+$/.test(ref.trim())) ? 'hawb' : 'mawb';
    return <TrackError input={ref} code={r.code === 'check_digit' ? 'check_digit' : 'invalid_format'} error={r.error} tab={tab} />;
  }
  return <Result data={r} />;
}

function PartyBlock({ label, p }: { label: string; p: Party }) {
  return (
    <div>
      <dt className="lbl !text-[11px]">{label}</dt>
      <dd className="mt-0.5 text-[14.5px] font-semibold text-ink">{p.name}</dd>
      <dd className="text-[13px] text-mute">{p.city}, {p.country}</dd>
    </div>
  );
}

function Fact({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div>
      <dt className="lbl !text-[11px]">{label}</dt>
      <dd className="num mt-0.5 text-[20px] font-semibold leading-tight text-ink">{value}</dd>
    </div>
  );
}

function Result({ data }: { data: TrackResponse }) {
  const { shipment: s, query, house } = data;
  const isHawb = query.kind === 'hawb';
  const title = isHawb ? house?.hawb ?? query.ref : s.mawb;
  const delivered = s.status === 'Delivered';
  const landed = ['Arrived', 'At handler', 'Notified', 'In customs', 'Customs cleared', 'Delivered'].includes(s.status);
  const etaLabel = delivered ? 'Delivered' : landed ? `Arrived at ${s.destination.iata}` : `ETA ${s.destination.iata}`;
  const etaAt = delivered && s.deliveredAt ? s.deliveredAt : s.eta;
  // Live delivery records are dates only; s.timeKnown is about the ETA.
  const etaKnown = delivered && s.deliveredAt ? capabilities.mode === 'sample' : s.timeKnown;
  const place = s.legs.length ? s.legs[0].from : s.origin;
  const consolText = s.houses > 0 ? `Links consolidation with ${s.houses} house ${s.houses === 1 ? 'bill' : 'bills'}` : 'Links consolidation';

  return (
    <>
      <SaveRecent item={{ ref: title, kind: isHawb ? 'hawb' : 'mawb', note: `${s.origin.iata} to ${s.destination.iata} · ${s.airline.name}` }} />
      <PageHero
        eyebrow={isHawb ? 'House bill' : 'Air waybill'}
        title={<span className="board tracking-[.04em]">{title}</span>}
        intro={isHawb
          ? s.mawb
            ? <>House bill in consol MAWB <Link href={`/track/${s.mawb}`} className="num font-semibold text-white underline decoration-white/30 underline-offset-4 hover:decoration-white">{s.mawb}</Link>, carried by {s.airline.name}.</>
            : <>House bill{s.mode === 'consol' ? ` in a Links consolidation${s.houses > 1 ? ` of ${s.houses} house bills` : ''}` : ''}, carried by {s.airline.name}.</>
          : <>{s.airline.name} · {s.mode === 'consol' ? consolText : 'Direct shipment'}</>}
        crumbs={[{ label: 'Home', href: '/' }, { label: 'Track', href: '/track' }, { label: title }]}
      >
        <div className="flex flex-wrap items-end gap-x-10 gap-y-5">
          <div>
            <div className="lbl on-dark !text-[11px]">Status</div>
            <StatusPill status={s.status} onDark className="mt-1 !text-[30px] !leading-none sm:!text-[36px]" />
          </div>
          <div>
            <div className="lbl on-dark !text-[11px]">{etaLabel}</div>
            <div className="num mt-1 text-[30px] font-semibold leading-none sm:text-[36px]">{fmtWhen(etaAt, etaKnown)}</div>
            <div className="mt-1 text-[12.5px] text-pale">{fmtDate(etaAt, { year: true })} · {etaKnown ? siteTzLabel() : 'time TBC'}</div>
          </div>
          <div className="board flex items-center gap-2 text-[24px] font-bold tracking-[.05em]">
            {s.origin.iata}<Icon name="arrowRight" size={18} className="text-redl" />{s.destination.iata}
            <Badge tone="darkGlass" className="ml-1 !font-sans">{s.mode === 'consol' ? 'Consol' : 'Direct'}</Badge>
          </div>
        </div>
        <div className="mt-6 flex flex-wrap gap-2.5"><CopyLink title={`Links tracking ${title}`} /></div>
      </PageHero>

      <Container className="py-10 sm:py-12">
        <div className="grid items-start gap-6 lg:grid-cols-[1.35fr_1fr]">
          <div className="grid gap-6">
            <Card title="Route and flights" right={<span className="text-[12.5px] text-mute">Updated {fmtDateTime(s.updatedAt)}</span>}>
              <RouteStrip legs={s.legs} origin={s.origin} destination={s.destination} />
            </Card>
            <Card title="Milestones">
              <Timeline milestones={s.milestones} />
            </Card>
          </div>

          <div className="grid gap-6 lg:sticky lg:top-20">
            {isHawb && house && (
              <Card title="This house bill" right={<Badge tone="red">{house.hawb}</Badge>}>
                <dl className="grid gap-4">
                  {house.shipper && <PartyBlock label="Shipper" p={house.shipper} />}
                  {house.consignee && <PartyBlock label="Consignee" p={house.consignee} />}
                  <div className={`grid grid-cols-3 gap-3 ${house.shipper || house.consignee ? 'border-t border-line pt-4' : ''}`}>
                    <Fact label="Pieces" value={fmtNum(house.pieces)} />
                    <Fact label="Weight" value={fmtKg(house.weightKg)} />
                    {house.commodity && <div className="col-span-3 sm:col-span-1"><dt className="lbl !text-[11px]">Goods</dt><dd className="mt-0.5 text-[14px] font-semibold text-ink">{house.commodity}</dd></div>}
                  </div>
                </dl>
              </Card>
            )}
            <Card title={isHawb ? (s.mawb ? 'Master air waybill' : s.mode === 'consol' ? 'Consol totals' : 'Shipment totals') : 'Shipment facts'}>
              <dl className="grid grid-cols-2 gap-x-4 gap-y-4">
                <Fact label="Pieces" value={fmtNum(s.pieces)} />
                <Fact label="Gross weight" value={fmtKg(s.weightKg)} />
                {s.chargeableKg != null && <Fact label="Chargeable" value={fmtKg(s.chargeableKg)} />}
                {s.volumeM3 != null && <Fact label="Volume" value={`${fmtNum(s.volumeM3, 2)} m³`} />}
                {s.hawbs.length === 0 && s.houses > 0 && <Fact label="House bills" value={fmtNum(s.houses)} />}
                {s.commodity && <div className="col-span-2"><dt className="lbl !text-[11px]">Commodity</dt><dd className="mt-0.5 text-[14.5px] font-semibold text-ink">{s.commodity}</dd></div>}
                {!isHawb && s.shipper && <div className="col-span-2 border-t border-line pt-4"><PartyBlock label="Shipper" p={s.shipper} /></div>}
                {!isHawb && s.consignee && <div className="col-span-2"><PartyBlock label="Consignee" p={s.consignee} /></div>}
                <div className="col-span-2 border-t border-line pt-4">
                  <dt className="lbl !text-[11px]">Routing</dt>
                  <dd className="mt-0.5 text-[14px] text-ink">
                    {capabilities.mode === 'live' && place.iata !== s.origin.iata && s.origin.iata ? `From ${s.origin.city} (${s.origin.iata}) via ${place.city} (${place.iata})` : `From ${place.city} (${place.iata})`} to {s.destination.city} ({s.destination.iata}){s.deliveryCity ? `, delivery in ${s.deliveryCity}` : ''}.
                  </dd>
                </div>
              </dl>
            </Card>

            {s.mode === 'consol' && s.hawbs.length > 0 && (
              <Card title="House bills in this consol" right={<Badge tone="mist">{s.hawbs.length}</Badge>}>
                <ul className="grid grid-cols-2 gap-2">
                  {s.hawbs.slice(0, 60).map(h => {
                    const on = isHawb && h === query.ref;
                    return (
                      <li key={h}>
                        <Link href={`/track/${h}`} aria-current={on ? 'page' : undefined} className={`num flex h-10 items-center justify-center rounded-lg border text-[15px] font-semibold tracking-[.03em] transition ${on ? 'border-red bg-badbg text-red' : 'border-line text-ink hover:border-navy hover:text-navy'}`}>{h}</Link>
                      </li>
                    );
                  })}
                </ul>
                {s.hawbs.length > 60 && <p className="mt-3 text-[12.5px] text-mute">Showing 60 of {s.hawbs.length}.</p>}
              </Card>
            )}
          </div>
        </div>

        <div className="mt-10">
          <h2 className="mb-3 font-display text-[22px] font-bold text-ink">Track another shipment</h2>
          <TrackBox className="max-w-2xl" />
        </div>
      </Container>
    </>
  );
}
