'use client';
/**
 * Tracking entry box with three modes: Air waybill (MAWB), House bill (Links HAWB) and Flight.
 * Validates client-side (MAWB format + IATA mod-7 check digit, HAWB "LNK"+7 digits, flight number)
 * and routes to /track/<MAWB|HAWB> or /track/flight/<FLIGHTNO>. Typing an obvious HAWB or flight
 * number in the wrong tab switches tabs automatically.
 *
 *   <TrackBox />                       // card on light backgrounds
 *   <TrackBox variant="hero" />        // glass card for PageHero / home hero
 *   <TrackBox defaultTab="flight" initialValue="EK9341" />
 */
import { useRouter } from 'next/navigation';
import { useId, useState, type FormEvent } from 'react';
import { parseFlightNo, parseHawb, parseMawb } from '@/lib/refs';
import { Icon } from './icons';
import { useCapabilities } from './SiteConfig';

export type TrackTab = 'mawb' | 'hawb' | 'flight';

const TABS: { id: TrackTab; label: string; placeholder: string; hint: string }[] = [
  { id: 'mawb', label: 'Air waybill', placeholder: 'e.g. 176-12345675', hint: '11 digits: airline prefix + serial. Dash optional.' },
  { id: 'hawb', label: 'House bill', placeholder: 'e.g. LNK0412305', hint: 'Links house bill: LNK followed by 7 digits.' },
  { id: 'flight', label: 'Flight', placeholder: 'e.g. EK 9341', hint: 'Airline code and number, today ±3 days.' },
];

/** Live mode: house bills are whatever the forwarder printed (letters and digits). */
const FREE_HAWB = {
  placeholder: 'House bill number',
  hint: 'The house bill number on your documents (letters and digits).',
  flightHint: 'Airline code and number of a flight with Links cargo.',
};

function parseFreeHawb(v: string): { ok: true; hawb: string } | { ok: false; error: string } {
  const h = v.trim().toUpperCase().replace(/[\s\-/.]/g, '');
  return /^[A-Z0-9]{3,30}$/.test(h) ? { ok: true, hawb: h } : { ok: false, error: 'Enter the house bill number as printed: letters and digits only.' };
}

/** Returns the target path or an error message. */
function resolve(tab: TrackTab, raw: string, free = false): { href: string } | { error: string } {
  const v = raw.trim();
  if (!v) return { error: 'Enter a number to track.' };
  if (tab === 'mawb') { const p = parseMawb(v); return p.ok ? { href: `/track/${p.mawb}` } : { error: p.error }; }
  if (tab === 'hawb') { const p = free ? parseFreeHawb(v) : parseHawb(v); return p.ok ? { href: `/track/${encodeURIComponent(p.hawb)}` } : { error: p.error }; }
  const p = parseFlightNo(v);
  return p.ok ? { href: `/track/flight/${p.compact}` } : { error: p.error };
}

/** Guess the right tab from what was typed. Free-form house bills can look like anything, so in that mode only an exact 11-digit number leaves the House bill tab. */
function sniff(v: string, tab: TrackTab, free: boolean): TrackTab | null {
  const s = v.trim().replace(/\s+/g, '').toUpperCase();
  if (free && tab === 'hawb') return /^\d{11}$/.test(s.replace(/[-.]/g, '')) ? 'mawb' : null;
  if (free && /^LNK/.test(s)) return null;
  if (/^LNK/.test(s)) return 'hawb';
  if (/^\d{3}[-\s]?\d/.test(v.trim())) return 'mawb';
  if (/^[A-Z][A-Z0-9]\d{1,4}$|^\d[A-Z]\d{1,4}$/.test(s)) return 'flight';
  return null;
}

export function TrackBox({ variant = 'card', defaultTab = 'mawb', initialValue = '', autoFocus = false, className = '' }: {
  variant?: 'card' | 'hero'; defaultTab?: TrackTab; initialValue?: string; autoFocus?: boolean; className?: string;
}) {
  const router = useRouter();
  const uid = useId();
  const free = useCapabilities().hawbFormat === 'free';
  const [tab, setTab] = useState<TrackTab>(defaultTab);
  const [value, setValue] = useState(initialValue);
  const [error, setError] = useState<string | null>(null);
  const base = TABS.find(t => t.id === tab)!;
  const meta = !free ? base : tab === 'hawb' ? { ...base, placeholder: FREE_HAWB.placeholder, hint: FREE_HAWB.hint } : tab === 'flight' ? { ...base, hint: FREE_HAWB.flightHint } : base;
  const hero = variant === 'hero';

  const onChange = (v: string) => {
    setValue(v);
    setError(null);
    const guess = sniff(v, tab, free);
    if (guess && guess !== tab) setTab(guess);
    const r = resolve(guess ?? tab, v, free);
    if ('href' in r) router.prefetch(r.href);
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const r = resolve(tab, value, free);
    if ('error' in r) { setError(r.error); return; }
    router.push(r.href);
  };

  return (
    <div className={`rounded-2xl p-2 ${hero ? 'border border-white/15 bg-white/[.07] shadow-[0_20px_60px_rgba(0,0,0,.25)] backdrop-blur-md' : 'border border-line bg-white shadow-[0_4px_18px_rgba(22,28,70,.06)]'} ${className}`}>
      <div role="tablist" aria-label="Track by" className="grid grid-cols-3 gap-1">
        {TABS.map(t => {
          const on = t.id === tab;
          return (
            <button key={t.id} type="button" role="tab" id={`${uid}-${t.id}`} aria-selected={on} aria-controls={`${uid}-panel`}
              onClick={() => { setTab(t.id); setError(null); }}
              className={`h-10 rounded-xl px-2 text-[13px] font-semibold transition sm:text-[14px] ${on ? (hero ? 'bg-white text-deep' : 'bg-navy text-white') : hero ? 'text-pale hover:bg-white/10 hover:text-white' : 'text-mute hover:bg-ice hover:text-ink'}`}>
              {t.label}
            </button>
          );
        })}
      </div>
      <form id={`${uid}-panel`} role="tabpanel" aria-labelledby={`${uid}-${tab}`} onSubmit={submit} noValidate className={`mt-2 rounded-xl p-3 sm:p-4 ${hero ? 'bg-white' : 'bg-ice'}`}>
        <label htmlFor={`${uid}-input`} className="lbl">{meta.label} number</label>
        <div className="mt-1.5 flex flex-col gap-2 sm:flex-row">
          <input
            id={`${uid}-input`}
            value={value}
            onChange={e => onChange(e.target.value)}
            placeholder={meta.placeholder}
            autoFocus={autoFocus}
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            inputMode={tab === 'mawb' ? 'numeric' : 'text'}
            aria-invalid={!!error}
            aria-describedby={`${uid}-hint`}
            className={`num h-12 min-w-0 flex-1 rounded-xl border bg-white px-3.5 text-[19px] tracking-[.04em] text-ink outline-none transition placeholder:text-[16px] placeholder:tracking-normal placeholder:text-mute/70 ${error ? 'border-red' : 'border-line focus:border-navy'}`}
          />
          <button type="submit" className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-red px-5 text-[15px] font-semibold text-white shadow-[0_6px_16px_rgba(211,58,53,.25)] transition hover:bg-[#bf2f2a]">
            <Icon name="search" size={17} />Track
          </button>
        </div>
        <p id={`${uid}-hint`} role={error ? 'alert' : undefined} className={`mt-2 text-[13px] ${error ? 'font-medium text-red' : 'text-mute'}`}>{error ?? meta.hint}</p>
      </form>
    </div>
  );
}
