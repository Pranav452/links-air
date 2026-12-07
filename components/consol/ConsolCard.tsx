import type { ConsolService } from '@/lib/types';
import { WEEKDAY_SHORT } from '@/lib/time';
import { fmtDate } from '@/lib/format';
import { Badge, Card } from '@/components/ui';
import { Icon } from '@/components/icons';
import { Countdown } from './Countdown';

/** ISO with origin offset → local wall clock pieces, without converting to the site time zone. */
const localDate = (iso: string) => iso.slice(0, 10);
const localTime = (iso: string) => iso.slice(11, 16);

export function ConsolCard({ s }: { s: ConsolService }) {
  const first = s.nextDepartures[0];
  return (
    <Card className="flex flex-col" pad={false}>
      <div className="p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="lbl">{s.origin.city}, {s.origin.country}</span>
          <Badge tone="mist">{s.carrier.code} · {s.carrier.name} · AWB {s.carrier.prefix}</Badge>
        </div>

        <div className="board mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-[30px] font-bold leading-none tracking-[.05em] text-ink">
          <span>{s.origin.iata}</span>
          {s.via && <><Icon name="arrowRight" size={18} className="text-pale" /><span className="text-[22px] text-mute" title={`via ${s.via.city}`}>{s.via.iata}</span></>}
          <Icon name="arrowRight" size={18} className="text-red" />
          <span className="text-navy">{s.destinations.join(' / ')}</span>
        </div>
        <p className="mt-1.5 text-[13px] text-mute">{s.via ? `Via ${s.via.city}` : 'Direct flight'} · {s.transitDays} days airport to airport</p>

        <ul className="mt-4 flex gap-1" aria-label={`Departs ${s.weekdayLabel}`}>
          {WEEKDAY_SHORT.map((d, i) => {
            const on = s.weekdays.includes(i + 1);
            return <li key={d} className={`board grid h-8 flex-1 place-items-center rounded-md text-[12px] font-semibold uppercase ${on ? 'bg-navy text-white' : 'bg-ice text-pale'}`}><span aria-hidden>{d.slice(0, 2)}</span><span className="sr-only">{d}{on ? ' departs' : ' no departure'}</span></li>;
          })}
        </ul>

        <dl className="mt-4 grid grid-cols-2 gap-3 text-[13px]">
          <div>
            <dt className="lbl !text-[11px]">Cut-off (local)</dt>
            <dd className="num mt-0.5 text-[20px] font-semibold text-ink">{s.cutoff.time}</dd>
            <dd className="text-[12px] text-mute">{s.cutoff.daysBefore === 0 ? 'Same day' : s.cutoff.daysBefore === 1 ? 'Day before departure' : `${s.cutoff.daysBefore} days before`}</dd>
          </div>
          <div>
            <dt className="lbl !text-[11px]">Transit</dt>
            <dd className="num mt-0.5 text-[20px] font-semibold text-ink">{s.transitDays} days</dd>
            <dd className="text-[12px] text-mute">{s.weekdayLabel}</dd>
          </div>
        </dl>

        {s.cutoff.label && <p className="sr-only">{s.cutoff.label}</p>}
        {first && (
          <p className="mt-4 flex items-center gap-2 rounded-xl bg-ice px-3.5 py-2.5 text-[13.5px] text-ink">
            <Icon name="clock" size={16} className="shrink-0 text-red" />
            <Countdown cutoffs={s.nextDepartures.map(d => d.cutoffAt)} fallback={`Next cut-off ${fmtDate(localDate(first.cutoffAt))}, ${localTime(first.cutoffAt)} local`} />
          </p>
        )}
      </div>

      <div className="border-t border-line">
        <div className="scroll-x">
          <table className="w-full min-w-[420px] text-left text-[13px]">
            <caption className="sr-only">Next departures for {s.origin.city} to {s.destinations.join(' and ')}</caption>
            <thead>
              <tr className="text-mute"><th className="lbl !text-[11px] px-5 py-2.5 font-semibold sm:px-6">Departs</th><th className="lbl !text-[11px] py-2.5 font-semibold">Cut-off (local)</th><th className="lbl !text-[11px] py-2.5 pr-5 font-semibold sm:pr-6">Arrives</th></tr>
            </thead>
            <tbody>
              {s.nextDepartures.map(d => (
                <tr key={d.date} className="border-t border-line">
                  <td className="num px-5 py-2.5 text-[15px] font-semibold text-ink sm:px-6">{fmtDate(d.date)}</td>
                  <td className="num py-2.5 text-[15px] text-ink">{fmtDate(localDate(d.cutoffAt), { weekday: false })}, {localTime(d.cutoffAt)}</td>
                  <td className="num py-2.5 pr-5 text-[15px] text-ink sm:pr-6">{fmtDate(d.arrives)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {s.notes && <p className="border-t border-line px-5 py-4 text-[13.5px] leading-relaxed text-mute sm:px-6">{s.notes}</p>}
    </Card>
  );
}
