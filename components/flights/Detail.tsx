/** Flight detail building blocks: route graphic, schedule table and progress timeline (server-safe). */
import type { Flight, FlightStatus } from '@/lib/types';
import { fmtDate, fmtRelative, fmtTime, minutesBetween } from '@/lib/format';
import { airportInfo } from '@/lib/gateways';
import { Icon } from '@/components/icons';

/** How far along its journey a flight is: 0 = not left, 1 = landed. */
export const STATUS_RANK: Record<FlightStatus, number> = {
  Scheduled: 0, 'On time': 0, Delayed: 0, Cancelled: -1, Departed: 1, Airborne: 2, Diverted: 2, Landed: 3, Arrived: 4,
};

const iso = (ms: number) => new Date(ms).toISOString();
export const durLabel = (min: number) => (min > 0 ? `${Math.floor(min / 60)} h ${String(min % 60).padStart(2, '0')} min` : '');
/** Gateway-side time, or the date alone when only the date is known (live ERP data). */
const whenAt = (f: Flight, v: string) => (f.timeKnown ? fmtTime(v) : fmtDate(v));

/** Departure at the first airport and arrival at the last, derived from the gateway time and block time. */
export function flightTimes(f: Flight) {
  const gw = Date.parse(f.actual ?? f.est ?? f.sched);
  const gwSched = Date.parse(f.sched);
  const dur = f.durationMin * 60000;
  return f.direction === 'arr'
    ? { depMs: gw - dur, arrMs: gw, depSched: gwSched - dur, arrSched: gwSched }
    : { depMs: gw, arrMs: gw + dur, depSched: gwSched, arrSched: gwSched + dur };
}

function progress(f: Flight, now: number): number {
  const rank = STATUS_RANK[f.status];
  if (rank <= 0) return 0;
  if (!f.timeKnown || f.durationMin <= 0) return rank >= 3 ? 1 : 0.5;
  if (f.direction === 'arr' && rank >= 3) return 1;
  if (f.direction === 'dep' && rank >= 3) return 1;
  const { depMs, arrMs } = flightTimes(f);
  const frac = arrMs > depMs ? (now - depMs) / (arrMs - depMs) : 0.5;
  return rank === 1 ? Math.min(0.08, Math.max(0.03, frac)) : Math.min(0.94, Math.max(0.1, frac));
}

function Node({ iata, city, country, label, time, sub, align, accent }: { iata: string; city: string; country: string; label: string; time: string; sub?: string; align: 'left' | 'right'; accent?: boolean }) {
  return (
    <div className={`min-w-0 ${align === 'right' ? 'text-right' : ''}`}>
      <div className={`board text-[40px] font-bold leading-none tracking-[.04em] sm:text-[64px] ${accent ? 'text-white' : 'text-pale'}`}>{iata}</div>
      <div className="mt-1 truncate text-[13px] font-semibold text-white sm:text-[15px]">{city}</div>
      <div className="truncate text-[12px] text-pale/80">{country}</div>
      <div className="board mt-3 sm:mt-4">
        <div className="text-[11px] font-semibold uppercase tracking-[.14em] text-pale/70">{label}</div>
        <div className="text-[24px] font-semibold leading-tight text-white sm:text-[30px]">{time}</div>
        {sub && <div className="text-[13px] text-pale/80">{sub}</div>}
      </div>
    </div>
  );
}

/** Origin → via → gateway (or reverse for departures), with times and a progress marker. */
export function RouteGraphic({ f, gatewayName, now }: { f: Flight; gatewayName: string; now: number }) {
  const arr = f.direction === 'arr';
  const t = flightTimes(f);
  const pct = Math.round(progress(f, now) * 100);
  const cancelled = f.status === 'Cancelled';
  const gwTime = f.actual ?? f.est ?? f.sched;
  const gwLabel = f.actual ? (arr ? 'Landed' : 'Departed') : f.est ? 'Expected' : 'Scheduled';
  const gwDelta = minutesBetween(f.sched, gwTime);
  const gwSub = !f.timeKnown ? 'time TBC' : gwTime !== f.sched && gwDelta != null && Math.abs(gwDelta) >= 1 ? `sched ${fmtTime(f.sched)} · ${gwDelta > 0 ? '+' : ''}${gwDelta} min` : 'on schedule';
  const depKnown = f.timeKnown && f.durationMin > 0;
  const gw = { iata: f.gateway, city: gatewayName, country: airportInfo(f.gateway)?.country ?? '' };
  const other = f.otherEnd;
  const left = arr
    ? <Node iata={other.iata} city={other.city} country={other.country} label="Departs" time={depKnown ? fmtTime(iso(t.depSched)) : '—'} sub={!depKnown ? 'time TBC' : f.via ? undefined : `${fmtDate(iso(t.depSched))}`} align="left" />
    : <Node {...gw} label={gwLabel} time={whenAt(f, gwTime)} sub={gwSub} align="left" accent />;
  const right = arr
    ? <Node {...gw} label={gwLabel} time={whenAt(f, gwTime)} sub={gwSub} align="right" accent />
    : <Node iata={other.iata} city={other.city} country={other.country} label="Arrives" time={fmtTime(iso(t.arrSched))} sub={fmtDate(iso(t.arrSched))} align="right" />;
  return (
    <div className="rounded-2xl border border-white/15 bg-deep/70 p-5 backdrop-blur-sm sm:p-7">
      <div className="grid grid-cols-[minmax(0,1fr)_minmax(60px,1.3fr)_minmax(0,1fr)] items-start gap-x-3 sm:gap-x-8">
        {left}
        <div className="relative mt-3 h-[86px] sm:mt-5" role="img" aria-label={`${f.status}, ${pct}% of the route flown`}>
          <div className="board absolute inset-x-0 top-0 text-center text-[12px] font-semibold uppercase tracking-[.12em] text-pale/80 sm:text-[13px]">{durLabel(f.durationMin)}</div>
          <div className="absolute inset-x-0 top-[34px] h-[3px] rounded-full bg-white/20" />
          <div className={`absolute left-0 top-[34px] h-[3px] rounded-full ${cancelled ? 'bg-transparent' : 'bg-red'}`} style={{ width: `${arr ? pct : pct}%` }} />
          {cancelled && <div className="absolute inset-x-0 top-[34px] h-[3px] border-t-[3px] border-dashed border-redl/70" />}
          <span className="absolute left-0 top-[28px] h-[15px] w-[15px] -translate-y-px rounded-full border-[3px] border-deep bg-white ring-1 ring-white/40" aria-hidden />
          <span className="absolute right-0 top-[28px] h-[15px] w-[15px] -translate-y-px rounded-full border-[3px] border-deep bg-white ring-1 ring-white/40" aria-hidden />
          {f.via && (
            <>
              <span className="absolute left-1/2 top-[29px] h-[13px] w-[13px] -translate-x-1/2 rounded-full border-2 border-pale bg-deep" aria-hidden />
              <div className="board absolute left-1/2 top-[50px] w-[120px] -translate-x-1/2 text-center">
                <div className="text-[11px] font-semibold uppercase tracking-[.12em] text-pale/70">via</div>
                <div className="text-[17px] font-semibold leading-none text-white">{f.via.iata}</div>
                <div className="truncate text-[11.5px] text-pale/80">{f.via.city}</div>
              </div>
            </>
          )}
          {!cancelled && (
            <span className="absolute top-[35px] grid h-9 w-9 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-red text-white shadow-[0_4px_14px_rgba(211,58,53,.5)]" style={{ left: `${pct}%` }} aria-hidden>
              <Icon name="plane" size={18} className="rotate-45" />
            </span>
          )}
        </div>
        {right}
      </div>
    </div>
  );
}

/** Scheduled / estimated / actual at the gateway. */
export function ScheduleTable({ f }: { f: Flight }) {
  const arr = f.direction === 'arr';
  if (!f.timeKnown) {
    // Dates only (live ERP data without flight-status times).
    const dateRows = [
      { label: arr ? 'Arrival date' : 'Departure date', value: fmtDate(f.sched, { year: true }), note: 'Time to be confirmed' },
      { label: arr ? 'Arrived' : 'Departed', value: f.actual ? fmtDate(f.actual) : '—', note: f.actual ? 'Recorded by Links' : f.remark ?? 'Not yet recorded' },
    ];
    return (
      <dl className="divide-y divide-line">
        {dateRows.map(r => (
          <div key={r.label} className="flex items-center justify-between gap-4 py-3 first:pt-0 last:pb-0">
            <div>
              <dt className="lbl">{r.label}</dt>
              <dd className="mt-0.5 text-[12.5px] text-mute">{r.note}</dd>
            </div>
            <dd className={`num text-[22px] font-semibold leading-none ${r.value !== '—' ? 'text-ink' : 'text-pale'}`}>{r.value}</dd>
          </div>
        ))}
      </dl>
    );
  }
  const rows = [
    { label: 'Scheduled', value: f.sched, note: fmtDate(f.sched, { year: true }) },
    { label: 'Estimated', value: f.est, note: f.est ? delta(f.sched, f.est) : 'Published a few hours before the flight' },
    { label: arr ? 'Actual landing' : 'Actual take-off', value: f.actual, note: f.actual ? delta(f.sched, f.actual) : 'Not yet' },
  ];
  return (
    <dl className="divide-y divide-line">
      {rows.map(r => (
        <div key={r.label} className="flex items-center justify-between gap-4 py-3 first:pt-0 last:pb-0">
          <div>
            <dt className="lbl">{r.label}</dt>
            <dd className="mt-0.5 text-[12.5px] text-mute">{r.note}</dd>
          </div>
          <dd className={`num text-[30px] font-semibold leading-none ${r.value ? 'text-ink' : 'text-pale'}`}>{r.value ? fmtTime(r.value) : '—'}</dd>
        </div>
      ))}
    </dl>
  );
}

function delta(sched: string, v: string) {
  const d = minutesBetween(sched, v);
  if (d == null || Math.abs(d) < 1) return 'On schedule';
  return `${d > 0 ? '+' : ''}${d} min vs schedule`;
}

interface Step { title: string; detail?: string; time?: string; timeNote?: string; done: boolean; dateOnly?: boolean }

function steps(f: Flight, gatewayName: string): Step[] {
  const arr = f.direction === 'arr';
  const rank = STATUS_RANK[f.status];
  const t = flightTimes(f);
  const o = f.otherEnd;
  const gwTime = f.actual ?? f.est ?? f.sched;
  const gwNote = f.actual ? 'actual' : f.est ? 'expected' : 'scheduled';
  if (arr && (!f.timeKnown || f.durationMin <= 0)) {
    // Live ERP data: no departure time or routing known; the gateway date only unless a flight-status API gave times.
    return [
      { title: `Departs ${o.city} (${o.iata})`, detail: f.cargoOrigin ? `Links cargo from ${f.cargoOrigin.city} (${f.cargoOrigin.iata})` : undefined, done: rank >= 1 },
      { title: 'In the air towards the gateway', detail: f.aircraft || undefined, done: rank >= 2 },
      { title: `Lands at ${gatewayName} (${f.gateway})`, time: gwTime, timeNote: f.timeKnown ? gwNote : f.actual ? 'arrived' : rank >= 3 ? 'per schedule' : 'due', dateOnly: !f.timeKnown, done: rank >= 3 },
      { title: 'Cargo with Links at the gateway', detail: f.handler || undefined, done: rank >= 4 },
    ];
  }
  if (arr) {
    return [
      { title: `Departs ${o.city} (${o.iata})`, detail: f.via ? `Routing via ${f.via.city} (${f.via.iata})` : 'Non-stop', time: iso(rank >= 1 ? t.depMs : t.depSched), timeNote: rank >= 1 ? 'departed' : 'scheduled', done: rank >= 1 },
      { title: 'In the air towards the gateway', detail: `${durLabel(f.durationMin)} block time${f.aircraft ? ` · ${f.aircraft}` : ''}`, done: rank >= 2 },
      { title: `Lands at ${gatewayName} (${f.gateway})`, detail: f.stand ? `Stand ${f.stand}` : undefined, time: gwTime, timeNote: gwNote, done: rank >= 3 },
      { title: 'Cargo at the handler', detail: f.handler, done: rank >= 4 },
    ];
  }
  return [
    { title: `Departs ${gatewayName} (${f.gateway})`, detail: `Handled by ${f.handler}`, time: gwTime, timeNote: gwNote, done: rank >= 1 },
    { title: 'In the air', detail: f.via ? `Routing via ${f.via.city} (${f.via.iata})` : 'Non-stop', done: rank >= 2 },
    { title: `Lands at ${o.city} (${o.iata})`, time: iso(rank >= 3 ? t.arrMs : t.arrSched), timeNote: rank >= 3 ? 'landed' : 'scheduled', done: rank >= 3 },
  ];
}

/** Vertical progress timeline. The first unfinished step is highlighted as "next". */
export function FlightTimeline({ f, gatewayName }: { f: Flight; gatewayName: string }) {
  const list = steps(f, gatewayName);
  const dead = f.status === 'Cancelled';
  const nextIdx = dead ? -1 : list.findIndex(s => !s.done);
  return (
    <ol className="relative">
      {list.map((s, i) => {
        const last = i === list.length - 1;
        const isNext = i === nextIdx;
        return (
          <li key={s.title} className="relative flex gap-4 pb-6 last:pb-0">
            {!last && <span className={`absolute left-[13px] top-7 bottom-0 w-0.5 ${s.done && list[i + 1].done ? 'bg-ok' : s.done ? 'bg-gradient-to-b from-ok to-line' : 'bg-line'}`} aria-hidden />}
            <span className={`relative z-10 grid h-7 w-7 shrink-0 place-items-center rounded-full ${s.done ? 'bg-ok text-white' : isNext ? 'bg-white text-red ring-2 ring-red' : 'bg-ice text-pale ring-1 ring-line'}`} aria-hidden>
              {s.done ? <Icon name="check" size={15} strokeWidth={2.4} /> : <span className={`h-2 w-2 rounded-full ${isNext ? 'bg-red' : 'bg-pale'}`} />}
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                <h3 className={`text-[15px] font-bold ${s.done || isNext ? 'text-ink' : 'text-mute'}`}>{s.title}</h3>
                {s.time && (
                  <span className="num whitespace-nowrap text-[15px] font-semibold text-ink">
                    {s.dateOnly ? fmtDate(s.time) : fmtTime(s.time)} <span className="text-[12px] font-medium uppercase tracking-[.06em] text-mute">{s.timeNote}</span>
                  </span>
                )}
              </div>
              {s.detail && <p className="mt-0.5 text-[13.5px] text-mute">{s.detail}</p>}
              {isNext && s.time && !s.dateOnly && <p className="mt-0.5 text-[12.5px] font-semibold text-red">Next · {fmtRelative(s.time)}</p>}
              {isNext && (!s.time || s.dateOnly) && <p className="mt-0.5 text-[12.5px] font-semibold text-red">Next</p>}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
