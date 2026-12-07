import type { Milestone } from '@/lib/types';
import { Icon } from '@/components/icons';
import { fmtWhen } from '@/lib/format';
import { MILESTONE_ICON } from './glossary';

/** Vertical milestone timeline: done, current (next up) and pending steps. */
export function Timeline({ milestones }: { milestones: Milestone[] }) {
  const cur = milestones.findIndex(m => !m.done);
  return (
    <ol className="relative">
      {milestones.map((m, i) => {
        const state = m.done ? 'done' : i === cur ? 'current' : 'pending';
        const last = i === milestones.length - 1;
        return (
          <li key={`${m.code}-${i}`} className="relative flex gap-4 pb-6 last:pb-0" aria-current={state === 'current' ? 'step' : undefined}>
            {!last && <span aria-hidden className={`absolute left-[17px] top-9 bottom-0 w-[2px] ${m.done && milestones[i + 1].done ? 'bg-ok' : m.done ? 'bg-gradient-to-b from-ok to-line' : 'bg-line'}`} />}
            <span className={`relative z-10 grid h-9 w-9 shrink-0 place-items-center rounded-full ring-4 ring-white ${state === 'done' ? 'bg-ok text-white' : state === 'current' ? 'bg-red text-white shadow-[0_0_0_6px_rgba(211,58,53,.15)]' : 'border-2 border-line bg-white text-pale'}`}>
              <Icon name={state === 'done' ? 'check' : MILESTONE_ICON[m.code]} size={16} />
            </span>
            <div className={`min-w-0 flex-1 rounded-xl ${state === 'current' ? 'border border-red/30 bg-badbg/50 px-3.5 py-2.5 -mt-1' : 'pt-1'}`}>
              <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                <div className="flex items-baseline gap-2">
                  <span className={`board text-[13px] font-bold tracking-[.12em] ${state === 'pending' ? 'text-pale' : 'text-navy'}`}>{m.code}</span>
                  <span className={`text-[15px] font-semibold ${state === 'pending' ? 'text-mute' : 'text-ink'}`}>{m.label}</span>
                </div>
                <span className={`num text-[15px] ${state === 'pending' ? 'text-mute' : 'font-semibold text-ink'}`}>
                  {m.done ? fmtWhen(m.at, m.timeKnown) : m.est ? <>Est. {fmtWhen(m.est, m.timeKnown)}</> : <span className="text-[13px]">Pending</span>}
                </span>
              </div>
              <div className="mt-0.5 flex items-center gap-2 text-[12.5px] text-mute">
                <Icon name="pin" size={12} />{m.location}
                {state === 'current' && <span className="rounded bg-red px-1.5 py-px text-[11px] font-bold uppercase tracking-wide text-white">Next</span>}
              </div>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
