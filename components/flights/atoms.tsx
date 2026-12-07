/** Small server-safe building blocks shared by the board and the detail page. */
import type { FlightKind, FlightRow } from '@/lib/types';
import { fmtDate, fmtTime, minutesBetween } from '@/lib/format';
import { Icon } from '@/components/icons';

export function AirlineBadge({ code, size = 'md', className = '' }: { code: string; size?: 'md' | 'lg'; className?: string }) {
  const dim = size === 'lg' ? 'h-12 w-14 text-[22px] rounded-xl' : 'h-8 w-10 text-[14px] rounded-md';
  return <span aria-hidden className={`board grid shrink-0 place-items-center bg-deep font-bold tracking-[.06em] text-white ${dim} ${className}`}>{code || '··'}</span>;
}

export function KindTag({ kind, className = '' }: { kind: FlightKind; className?: string }) {
  if (kind === 'unknown') return <span className={`text-[14px] text-pale ${className}`} aria-label="Flight type not known">—</span>;
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap text-[14px] uppercase tracking-[.06em] text-mute ${className}`}>
      <Icon name={kind === 'freighter' ? 'box' : 'plane'} size={15} className={kind === 'freighter' ? 'text-navy' : 'text-peri'} />
      {kind === 'freighter' ? 'Freighter' : 'Belly'}
    </span>
  );
}

export function ConsolBadge({ count, className = '' }: { count: number; className?: string }) {
  if (count <= 0) return <span className="text-pale" aria-label="No Links consol">—</span>;
  return (
    <span title={`${count} Links consol MAWB${count > 1 ? 's' : ''} on board`} className={`board inline-flex h-6 items-center rounded bg-badbg px-2 text-[13px] font-semibold text-red ${className}`}>
      LINKS ×{count}
    </span>
  );
}

/** Scheduled time, struck through when the expected/actual time differs by 5+ min, with the new time underneath. */
export function TimeCell({ f, big = true }: { f: Pick<FlightRow, 'sched' | 'est' | 'actual'> & { timeKnown?: boolean }; big?: boolean }) {
  if (f.timeKnown === false) {
    // Date only (live ERP data): never a made-up 00:00.
    return (
      <div className="board">
        <div className={`${big ? 'text-[20px]' : 'text-[17px]'} font-semibold leading-none text-ink`}>{fmtDate(f.sched)}</div>
        <div className="mt-1 font-sans text-[12px] text-mute">Time TBC</div>
      </div>
    );
  }
  const expected = f.actual ?? f.est;
  const diff = minutesBetween(f.sched, expected);
  const changed = expected != null && diff != null && Math.abs(diff) >= 5;
  const late = (diff ?? 0) > 0;
  return (
    <div className="board">
      <div className={`${big ? 'text-[22px]' : 'text-[19px]'} font-semibold leading-none ${changed ? 'text-mute line-through decoration-1' : 'text-ink'}`}>{fmtTime(f.sched)}</div>
      {expected && (changed || f.actual) && (
        <div className={`mt-1 flex items-center gap-1 text-[15px] font-semibold leading-none ${changed ? (late ? 'text-warn' : 'text-ok') : 'text-ok'}`}>
          <span className="text-[11px] font-semibold uppercase tracking-[.1em] opacity-80">{f.actual ? 'act' : 'est'}</span>{fmtTime(expected)}
        </div>
      )}
    </div>
  );
}

/** Expected/actual gateway-side time when it differs from schedule by 5+ min (or is actual); `late` tells the direction. */
export function timeChange(f: Pick<FlightRow, 'sched' | 'est' | 'actual'>): { changed: boolean; expected: string | null; late: boolean } {
  const expected = f.actual ?? f.est ?? null;
  const diff = minutesBetween(f.sched, expected);
  const changed = expected != null && diff != null && Math.abs(diff) >= 5;
  return { changed, expected, late: (diff ?? 0) > 0 };
}
