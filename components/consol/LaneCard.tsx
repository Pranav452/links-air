import type { ConsolLane } from '@/lib/types';
import { WEEKDAY_SHORT } from '@/lib/time';
import { fmtDate, fmtNum } from '@/lib/format';
import { Badge, Card } from '@/components/ui';
import { Icon } from '@/components/icons';

/** Live mode: a real Links air-import lane (origin to gateway) over the look-back window. Counts only. */
export function LaneCard({ lane, windowDays, compact = false }: { lane: ConsolLane; windowDays?: number; compact?: boolean }) {
  const shown = lane.airlines.slice(0, 3);
  const more = lane.airlines.length - shown.length;
  const inner = (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="lbl">{lane.origin.city}, {lane.origin.country}</span>
        <span className="text-[12px] text-mute">to {lane.gatewayCity}</span>
      </div>
      <div className="board mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-[28px] font-bold leading-none tracking-[.05em] text-ink">
        <span>{lane.origin.iata}</span>
        <Icon name="arrowRight" size={18} className="text-red" />
        <span className="text-navy">{lane.gateway}</span>
      </div>
      {shown.length > 0 && (
        <ul className="mt-3 flex flex-wrap gap-1.5" aria-label="Airlines used">
          {shown.map(a => <li key={a.code || a.prefix}><Badge tone="mist">{a.code || `AWB ${a.prefix}`} · {a.name}</Badge></li>)}
          {more > 0 && <li className="self-center text-[12px] text-mute">+{more} more</li>}
        </ul>
      )}
      <ul className="mt-4 flex gap-1" aria-label={lane.weekdayLabel ? `Flights seen ${lane.weekdayLabel}` : 'No flights seen'}>
        {WEEKDAY_SHORT.map((d, i) => {
          const on = lane.weekdays.includes(i + 1);
          return <li key={d} className={`board grid h-7 flex-1 place-items-center rounded-md text-[12px] font-semibold uppercase ${on ? 'bg-navy text-white' : 'bg-ice text-pale'}`}><span aria-hidden>{d.slice(0, 2)}</span><span className="sr-only">{d}{on ? ' flights seen' : ' none'}</span></li>;
        })}
      </ul>
      <dl className="mt-4 grid grid-cols-3 gap-3 border-t border-line pt-4 text-[13px]">
        <div><dt className="lbl !text-[11px]">Shipments</dt><dd className="num mt-0.5 text-[20px] font-semibold text-ink">{fmtNum(lane.jobs)}</dd></div>
        <div><dt className="lbl !text-[11px]">Consols</dt><dd className="num mt-0.5 text-[20px] font-semibold text-ink">{fmtNum(lane.consols)}</dd></div>
        <div><dt className="lbl !text-[11px]">Weight</dt><dd className="num mt-0.5 text-[20px] font-semibold text-ink">{fmtNum(lane.weightKg / 1000, 1)}<span className="text-[13px] text-mute"> t</span></dd></div>
        <div className="col-span-3 grid grid-cols-2 gap-3">
          <div><dt className="lbl !text-[11px]">Last flight</dt><dd className="mt-0.5 font-semibold text-ink">{lane.lastFlight ? fmtDate(lane.lastFlight) : '—'}</dd></div>
          <div><dt className="lbl !text-[11px]">Next flight</dt><dd className="mt-0.5 font-semibold text-ink">{lane.nextFlight ? fmtDate(lane.nextFlight) : 'None booked yet'}</dd></div>
        </div>
      </dl>
      {!compact && <p className="mt-3 text-[12px] text-mute">{lane.flights} flights · {lane.mawbs} air waybills{windowDays ? ` in the last ${windowDays} days` : ''}</p>}
    </>
  );
  if (compact) {
    return (
      <Card href={`/consol?origin=${lane.origin.iata}`} className="group flex flex-col">
        {inner}
        <span className="mt-4 inline-flex items-center gap-1.5 text-[14px] font-semibold text-navy group-hover:text-red">Lane details <Icon name="arrowRight" size={16} /></span>
      </Card>
    );
  }
  return <Card className="flex flex-col">{inner}</Card>;
}
