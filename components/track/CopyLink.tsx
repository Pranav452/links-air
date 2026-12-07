'use client';
import { useEffect, useRef, useState } from 'react';
import { Icon } from '@/components/icons';

/** Share (native sheet on phones) or copy the current page link. */
export function CopyLink({ title, className = '' }: { title?: string; className?: string }) {
  const [state, setState] = useState<'idle' | 'ok' | 'fail'>('idle');
  const t = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(t.current), []);

  const flash = (s: 'ok' | 'fail') => { setState(s); clearTimeout(t.current); t.current = setTimeout(() => setState('idle'), 2200); };
  const onClick = async () => {
    const url = window.location.href;
    try {
      if (navigator.share && window.matchMedia('(pointer: coarse)').matches) { await navigator.share({ title, url }); return; }
    } catch (e) { if ((e as Error).name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(url); flash('ok'); } catch { flash('fail'); }
  };
  return (
    <button type="button" onClick={onClick} className={`inline-flex h-10 items-center gap-2 rounded-xl border border-white/25 px-4 text-[14px] font-semibold text-white transition hover:bg-white/10 ${className}`}>
      <Icon name={state === 'ok' ? 'check' : 'external'} size={16} />
      <span aria-live="polite">{state === 'ok' ? 'Link copied' : state === 'fail' ? 'Copy failed' : 'Share link'}</span>
    </button>
  );
}
