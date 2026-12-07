/**
 * Flight board table (server-safe, no hooks). Scrolls horizontally inside its own container on
 * small screens. Each flight number links to /flights/[id].
 *
 *   <FlightBoard rows={data.rows} dir="arr" />                       // light, for /flights
 *   <FlightBoard rows={rows} dir="arr" variant="dark" showGateway />  // airport-board look (home)
 */
import Link from 'next/link';
import type { Direction, FlightRow } from '@/lib/types';
import { fmtDate, fmtTime, fmtTonnes, minutesBetween } from '@/lib/format';
import { StatusPill } from './ui';
import { Icon } from './icons';

export interface FlightBoardProps {
  rows: FlightRow[];
  dir: Direction;
  variant?: 'light' | 'dark';
  /** Show the gateway column (useful when the board mixes gateways). */
  showGateway?: boolean;
  /** Show the cargo (tonnes) column. Default true. */
  showLoad?: boolean;
  /** Accessible caption (visually hidden). */
  caption?: string;
  className?: string;
}

export function FlightBoard({ rows, dir, variant = 'light', showGateway = false, showLoad = true, caption, className = '' }: FlightBoardProps) {
  const dark = variant === 'dark';
  const th = `board px-3 py-2.5 text-left text-[12px] font-semibold uppercase tracking-[.12em] ${dark ? 'text-pale/70' : 'text-mute'}`;
  const td = 'px-3 py-3 align-middle';
  // Live mode rows: Links cargo only, flight type not known.
  const linksOnly = rows.length > 0 && rows.every(r => r.kind === 'unknown');
  return (
    <div className={`scroll-x rounded-2xl ${dark ? 'bg-deep ring-1 ring-white/10' : 'border border-line bg-white'} ${className}`}>
      <table className="w-full min-w-[680px] border-collapse">
        {caption && <caption className="sr-only">{caption}</caption>}
        <thead className={dark ? 'border-b border-white/10' : 'border-b border-line bg-ice'}>
          <tr>
            <th scope="col" className={th}>Time</th>
            <th scope="col" className={th}>Flight</th>
            <th scope="col" className={th}>{dir === 'arr' ? 'From' : 'To'}</th>
            {showGateway && <th scope="col" className={th}>{dir === 'arr' ? 'Into' : 'From'}</th>}
            <th scope="col" className={th}>{linksOnly ? 'Links' : 'Type'}</th>
            {showLoad && <th scope="col" className={`${th} text-right`}>{linksOnly ? 'Links cargo' : 'Cargo'}</th>}
            <th scope="col" className={th}>Status</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(f => {
            const expected = f.actual ?? f.est;
            const diff = minutesBetween(f.sched, expected);
            const changed = f.timeKnown && expected && diff != null && Math.abs(diff) >= 5;
            return (
              <tr key={f.id} className={`board ${dark ? 'border-b border-white/[.07] text-white last:border-0 hover:bg-white/[.04]' : 'border-b border-line text-ink last:border-0 hover:bg-ice/70'}`}>
                <td className={td}>
                  {f.timeKnown ? (
                    <div className={`text-[20px] font-semibold leading-none ${changed ? (dark ? 'text-pale/60 line-through decoration-1' : 'text-mute line-through decoration-1') : ''}`}>{fmtTime(f.sched)}</div>
                  ) : (
                    <>
                      <div className="text-[18px] font-semibold leading-none">{fmtDate(f.sched)}</div>
                      <div className={`mt-1 font-sans text-[12px] ${dark ? 'text-pale/70' : 'text-mute'}`}>Time TBC</div>
                    </>
                  )}
                  {changed && <div className={`mt-1 text-[15px] font-semibold ${dark ? 'text-[#F5C26B]' : 'text-warn'}`}>{f.actual ? '' : 'exp '}{fmtTime(expected)}</div>}
                </td>
                <td className={td}>
                  <Link href={`/flights/${f.id}`} className={`text-[18px] font-semibold tracking-[.04em] ${dark ? 'text-white hover:text-pale' : 'text-navy hover:text-red'}`}>{f.flightNo}</Link>
                  <div className={`font-sans text-[12px] ${dark ? 'text-pale/70' : 'text-mute'}`}>{f.airline.name}</div>
                </td>
                <td className={td}>
                  <div className="text-[17px] font-semibold uppercase tracking-[.03em]">{f.otherEnd.city}</div>
                  <div className={`text-[13px] ${dark ? 'text-pale/70' : 'text-mute'}`}>{f.otherEnd.iata}{f.via ? ` · via ${f.via.iata}` : ''}{f.cargoOrigin ? ` · cargo from ${f.cargoOrigin.iata}` : ''}</div>
                </td>
                {showGateway && <td className={`${td} text-[17px] font-semibold tracking-[.08em]`}>{f.gateway}</td>}
                <td className={td}>
                  {f.kind !== 'unknown' && (
                    <span className={`inline-flex items-center gap-1.5 text-[14px] uppercase tracking-[.06em] ${dark ? 'text-pale' : 'text-mute'}`}>
                      <Icon name={f.kind === 'freighter' ? 'box' : 'plane'} size={15} />{f.kind}
                    </span>
                  )}
                  {f.kind === 'unknown' && f.consolCount === 0 && <span className={`text-[14px] ${dark ? 'text-pale/70' : 'text-mute'}`}>Direct</span>}
                  {f.consolCount > 0 && (
                    <span title={`${f.consolCount} Links consol MAWB${f.consolCount > 1 ? 's' : ''} on board`} className={`${f.kind === 'unknown' ? '' : 'ml-2 '}inline-flex h-5 items-center rounded px-1.5 text-[12px] font-semibold ${dark ? 'bg-red/90 text-white' : 'bg-badbg text-red'}`}>
                      LINKS ×{f.consolCount}
                    </span>
                  )}
                </td>
                {showLoad && <td className={`${td} text-right text-[16px]`}>{fmtTonnes(f.cargoKg)}</td>}
                <td className={td}>
                  <StatusPill status={f.status} onDark={dark} />
                  {f.remark && (f.status === 'Diverted' || !f.timeKnown) && <div className={`mt-1 font-sans text-[12px] ${dark ? 'text-pale/70' : 'text-mute'}`}>{f.remark}</div>}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
