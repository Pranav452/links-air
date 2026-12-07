'use client';
/** "Next cut-off in 5 h 10 min". Renders a static label on the server, then ticks once a minute. */
import { useEffect, useState } from 'react';
import { fmtRelative } from '@/lib/format';

export function Countdown({ cutoffs, fallback }: { cutoffs: string[]; fallback: string }) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(t);
  }, []);
  if (now === null) return <>{fallback}</>;
  const next = cutoffs.find(c => new Date(c).getTime() > now);
  if (!next) return <>Cut-off passed</>;
  const mins = (new Date(next).getTime() - now) / 60000;
  return <span className={mins < 360 ? 'font-semibold text-red' : ''}>Next cut-off {fmtRelative(next, now)}</span>;
}
