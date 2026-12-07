import Link from 'next/link';
import type { Airport, Leg } from '@/lib/types';
import { StatusPill } from '@/components/ui';
import { Icon } from '@/components/icons';
import { fmtDateTime, fmtWhen } from '@/lib/format';

function Times({ label, actual, est, sched, timeKnown = true }: { label: string; actual?: string; est?: string; sched?: string; timeKnown?: boolean }) {
  const main = actual ?? est ?? sched;
  const differs = timeKnown && sched && (actual ?? est) && (actual ?? est) !== sched;
  return (
    <div>
      <dt className="lbl !text-[11px]">{label}</dt>
      <dd className="num mt-0.5 text-[16px] font-semibold text-ink">
        {main ? fmtWhen(main, timeKnown) : '—'}
        {main && <span className="ml-1.5 text-[12px] font-normal text-mute">{actual ? 'actual' : est ? 'est.' : timeKnown ? 'sched.' : 'date · time TBC'}</span>}
      </dd>
      {differs && sched && <dd className="num text-[12px] text-mute">sched. {fmtDateTime(sched)}</dd>}
    </div>
  );
}

/**
 * Origin → hub(s) → gateway strip with progress, then one card per flight leg.
 * `origin` (optional) is the shipment's origin: shown first when the first flight starts elsewhere (live data:
 * cargo trucked or flown to the departure airport); `destination` is used when no flight is recorded yet.
 */
export function RouteStrip({ legs, origin, destination }: { legs: Leg[]; origin?: Airport; destination?: Airport }) {
  if (!legs.length) {
    if (!origin || !destination) return null;
    return (
      <div>
        <div className="board flex items-center gap-2 text-[22px] font-bold tracking-[.05em] text-ink">
          {origin.iata}<Icon name="arrowRight" size={16} className="text-red" />{destination.iata}
          <span className="font-sans text-[13px] font-normal tracking-normal text-mute">{origin.city} to {destination.city}</span>
        </div>
        <p className="mt-3 rounded-xl border border-dashed border-pale bg-ice px-4 py-3 text-[14px] text-mute">Flight not yet recorded. It appears here once Links has the flight details.</p>
      </div>
    );
  }
  const lead = origin && origin.iata && origin.iata !== legs[0].from.iata ? [origin] : [];
  const nodes = [...lead, legs[0].from, ...legs.map(l => l.to)];
  const off = lead.length;
  // A leading origin node is "reached" (the cargo started there); leg i ends at node i + 1 + off.
  const reached = (i: number) => i <= off || legs[i - 1 - off]?.status === 'Arrived';

  return (
    <div>
      <ol className="flex items-start" aria-label="Route">
        {nodes.map((n, i) => {
          const last = i === nodes.length - 1;
          const seg = i < off ? undefined : legs[i - off];
          const segCls = i < off ? 'border-t-[3px] border-dashed border-navy/40 !h-0 bg-transparent' : !seg ? '' : seg.status === 'Arrived' ? 'bg-red' : seg.status === 'Departed' ? 'bg-gradient-to-r from-red to-line' : 'bg-line';
          return (
            <li key={`${n.iata}-${i}`} className={`relative flex min-w-0 ${last ? '' : 'flex-1'}`}>
              <div className="flex w-[64px] shrink-0 flex-col items-start">
                <span className={`grid h-9 w-9 place-items-center rounded-full ring-4 ring-white ${reached(i) ? (last ? 'bg-red text-white' : 'bg-navy text-white') : 'border-2 border-line bg-white text-pale'}`}>
                  <Icon name={i === 0 ? 'departure' : last ? 'arrival' : 'pin'} size={16} />
                </span>
                <span className="board mt-2 text-[24px] font-bold leading-none tracking-[.05em] text-ink">{n.iata}</span>
                <span className="mt-1 w-[88px] truncate text-[12px] text-mute">{n.city}</span>
              </div>
              {!last && <span aria-hidden className={`mt-[17px] h-[3px] flex-1 rounded-full ${segCls}`} />}
            </li>
          );
        })}
      </ol>

      <ul className="mt-6 grid gap-3">
        {legs.map(l => {
          const inner = (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="board grid h-8 min-w-9 place-items-center rounded-lg bg-deep px-1.5 text-[14px] font-bold tracking-[.06em] text-white">{l.airline.code}</span>
                  <span className="board text-[20px] font-bold tracking-[.04em] text-ink">{l.flightNo}</span>
                  {l.kind && l.kind !== 'unknown' && <span className="text-[12px] text-mute">{l.kind === 'freighter' ? 'Freighter' : 'Belly'}{l.aircraft ? ` · ${l.aircraft}` : ''}</span>}
                </div>
                <StatusPill status={l.status} />
              </div>
              <div className="board mt-2.5 flex items-center gap-2 text-[17px] font-semibold text-ink">
                <span>{l.from.iata}</span><Icon name="arrowRight" size={15} className="text-red" /><span>{l.to.iata}</span>
                <span className="font-sans text-[13px] font-normal text-mute">{l.from.city} to {l.to.city}</span>
              </div>
              <dl className="mt-3 grid gap-3 sm:grid-cols-2">
                <Times label={`Departure ${l.from.iata}`} actual={l.actualDep} est={l.estDep} sched={l.schedDep} timeKnown={l.timeKnown} />
                <Times label={`Arrival ${l.to.iata}`} actual={l.actualArr} est={l.estArr} sched={l.schedArr} timeKnown={l.timeKnown} />
              </dl>
              {l.statusBy && <p className="mt-2 text-[11.5px] text-mute">Live status by {l.statusBy}</p>}
              {l.flightId && <span className="mt-3 inline-flex items-center gap-1.5 text-[13.5px] font-semibold text-navy group-hover:text-red">Flight details <Icon name="arrowRight" size={15} /></span>}
            </>
          );
          const cls = 'group block rounded-xl border border-line p-4';
          return (
            <li key={l.seq}>
              {l.flightId
                ? <Link href={`/flights/${l.flightId}`} className={`${cls} transition hover:border-navy`}>{inner}</Link>
                : <div className={cls}>{inner}</div>}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
