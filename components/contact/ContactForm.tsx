'use client';
import { useId, useState, type FormEvent } from 'react';
import { parseHawb, parseMawb } from '@/lib/refs';
import { Icon } from '@/components/icons';
import { Notice } from '@/components/ui';

const TOPICS = ['New consol booking', 'Shipment status', 'Customs & delivery', 'Rates', 'Other'] as const;
type Field = 'name' | 'email' | 'phone' | 'mawb' | 'hawb' | 'message';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function ContactForm({ to, placeholder }: { to: string; placeholder: boolean }) {
  const uid = useId();
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [sent, setSent] = useState(false);

  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const v = (k: string) => String(f.get(k) ?? '').trim();
    const err: Partial<Record<Field, string>> = {};
    if (!v('name')) err.name = 'Please enter your name.';
    if (!EMAIL_RE.test(v('email'))) err.email = 'Enter a valid email address.';
    if (v('phone') && !/^[+\d][\d\s().\-/]{5,}$/.test(v('phone'))) err.phone = 'Enter a phone number with digits only, e.g. +39 02 1234 5678.';
    if (v('mawb')) { const m = parseMawb(v('mawb')); if (!m.ok) err.mawb = m.error; }
    if (v('hawb')) { const h = parseHawb(v('hawb')); if (!h.ok) err.hawb = h.error; }
    if (v('message').length < 10) err.message = 'Please write a few words about your request.';
    setErrors(err);
    if (Object.keys(err).length) { setSent(false); return; }

    const mawb = v('mawb') ? (parseMawb(v('mawb')) as { mawb: string }).mawb : '';
    const hawb = v('hawb') ? (parseHawb(v('hawb')) as { hawb: string }).hawb : '';
    const lines = [v('message'), '', '---', `Name: ${v('name')}`];
    if (v('company')) lines.push(`Company: ${v('company')}`);
    lines.push(`Email: ${v('email')}`);
    if (v('phone')) lines.push(`Phone: ${v('phone')}`);
    if (mawb) lines.push(`MAWB: ${mawb}`);
    if (hawb) lines.push(`HAWB: ${hawb}`);
    const subject = `[${v('topic')}] ${mawb || hawb || v('name')}`;
    const href = `mailto:${to}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(lines.join('\n'))}`;
    setSent(true);
    window.location.href = href;
  };

  const inp = (k: Field) => `h-11 w-full min-w-0 rounded-xl border bg-white px-3 text-[15px] text-ink outline-none transition placeholder:text-mute/70 ${errors[k] ? 'border-red' : 'border-line focus:border-navy'}`;
  const fieldProps = (k: Field) => ({ id: `${uid}-${k}`, name: k, 'aria-invalid': !!errors[k], 'aria-describedby': errors[k] ? `${uid}-${k}-e` : undefined });
  const Err = ({ k }: { k: Field }) => errors[k] ? <p id={`${uid}-${k}-e`} role="alert" className="mt-1 text-[12.5px] font-medium text-red">{errors[k]}</p> : null;

  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-4 sm:grid-cols-2">
      <div>
        <label htmlFor={`${uid}-name`} className="lbl">Name *</label>
        <input {...fieldProps('name')} autoComplete="name" className={`mt-1 ${inp('name')}`} />
        <Err k="name" />
      </div>
      <div>
        <label htmlFor={`${uid}-company`} className="lbl">Company</label>
        <input id={`${uid}-company`} name="company" autoComplete="organization" className={`mt-1 ${inp('name').replace('border-red', 'border-line')}`} />
      </div>
      <div>
        <label htmlFor={`${uid}-email`} className="lbl">Email *</label>
        <input {...fieldProps('email')} type="email" autoComplete="email" inputMode="email" className={`mt-1 ${inp('email')}`} />
        <Err k="email" />
      </div>
      <div>
        <label htmlFor={`${uid}-phone`} className="lbl">Phone</label>
        <input {...fieldProps('phone')} type="tel" autoComplete="tel" className={`mt-1 ${inp('phone')}`} />
        <Err k="phone" />
      </div>
      <div className="sm:col-span-2">
        <label htmlFor={`${uid}-topic`} className="lbl">Topic</label>
        <span className="relative mt-1 block">
          <select id={`${uid}-topic`} name="topic" defaultValue={TOPICS[0]} className="h-11 w-full cursor-pointer appearance-none rounded-xl border border-line bg-white pl-3 pr-9 text-[15px] text-ink outline-none transition focus:border-navy">
            {TOPICS.map(t => <option key={t}>{t}</option>)}
          </select>
          <Icon name="chevronDown" size={16} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-mute" />
        </span>
      </div>
      <div>
        <label htmlFor={`${uid}-mawb`} className="lbl">MAWB (optional)</label>
        <input {...fieldProps('mawb')} placeholder="176-12345675" autoComplete="off" inputMode="numeric" className={`num mt-1 text-[17px] tracking-[.04em] ${inp('mawb')}`} />
        <Err k="mawb" />
      </div>
      <div>
        <label htmlFor={`${uid}-hawb`} className="lbl">HAWB (optional)</label>
        <input {...fieldProps('hawb')} placeholder="LNK0412305" autoComplete="off" autoCapitalize="characters" className={`num mt-1 text-[17px] tracking-[.04em] ${inp('hawb')}`} />
        <Err k="hawb" />
      </div>
      <div className="sm:col-span-2">
        <label htmlFor={`${uid}-message`} className="lbl">Message *</label>
        <textarea {...fieldProps('message')} rows={5} className={`mt-1 w-full min-w-0 rounded-xl border bg-white px-3 py-2.5 text-[15px] text-ink outline-none transition ${errors.message ? 'border-red' : 'border-line focus:border-navy'}`} />
        <Err k="message" />
      </div>
      <div className="flex flex-col gap-3 sm:col-span-2">
        <button type="submit" className="inline-flex h-12 items-center justify-center gap-2 self-start rounded-xl bg-red px-6 text-[15px] font-semibold text-white shadow-[0_6px_16px_rgba(211,58,53,.28)] transition hover:bg-[#bf2f2a]">
          <Icon name="mail" size={17} />Open in my email app
        </button>
        <p className="text-[12.5px] leading-relaxed text-mute">This form has no server. When you press the button it opens a prepared email to <span className="font-semibold text-ink">{to}</span> in your own email app; nothing is sent until you send that email.{placeholder && ' That address is a placeholder until Links confirms the real one.'}</p>
        {sent && <Notice tone="info">Your email app should now open with the message ready. If nothing happened, copy the address above and write to us directly.</Notice>}
      </div>
    </form>
  );
}
