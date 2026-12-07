'use client';
import { useCapabilities } from '@/components/SiteConfig';
import { useBoardUrl } from './url';

const TABS = [
  { value: 'arr', label: 'Arrivals' },
  { value: 'dep', label: 'Departures' },
];

/** Underline Arrivals / Departures tabs (URL param `dir`; arrivals is the default and carries no param). Render inside a Suspense boundary. */
export function DirTabs() {
  const { sp, set } = useBoardUrl();
  const { departures } = useCapabilities();
  const active = departures && sp.get('dir') === 'dep' ? 'dep' : 'arr';
  if (!departures) {
    // Imports only (live mode): a plain heading instead of tabs.
    return <h2 className="-mb-px inline-block border-b-[3px] border-red pb-2 font-display text-[22px] font-semibold uppercase tracking-[.02em] text-ink sm:text-[28px]">Arrivals</h2>;
  }
  return (
    <div role="tablist" aria-label="Direction" className="flex gap-6 sm:gap-8">
      {TABS.map(t => {
        const on = t.value === active;
        return (
          <button key={t.value} role="tab" type="button" aria-selected={on} onClick={() => set({ dir: t.value === 'arr' ? null : t.value }, { resetPage: true })}
            className={`-mb-px border-b-[3px] pb-2 font-display text-[22px] font-semibold uppercase tracking-[.02em] transition sm:text-[28px] ${on ? 'border-red text-ink' : 'border-transparent text-mute hover:text-ink'}`}>
            {t.label}
          </button>
        );
      })}
    </div>
  );
}
