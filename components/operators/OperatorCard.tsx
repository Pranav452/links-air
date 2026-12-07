import Link from 'next/link';
import type { OperatorRow } from '@/lib/types';
import { Badge } from '@/components/ui';
import { Icon } from '@/components/icons';
import { OperatorAvatar } from './OperatorAvatar';
import { CATEGORY_ICON, trackHref } from './meta';

/** Directory card. The name is a stretched link; the "Track" link sits above it. */
export function OperatorCard({ op }: { op: OperatorRow }) {
  const airline = op.category === 'Airline';
  return (
    <article className="group relative flex h-full min-w-0 flex-col rounded-2xl border border-line bg-white p-5 shadow-[0_4px_18px_rgba(22,28,70,.06)] transition hover:-translate-y-0.5 hover:border-pale hover:shadow-[0_10px_28px_rgba(22,28,70,.12)]">
      <div className="flex items-start gap-3">
        <OperatorAvatar name={op.name} iata={op.iata} />
        <div className="min-w-0">
          <Badge tone="mist" icon={CATEGORY_ICON[op.category]}>{op.category}</Badge>
        </div>
      </div>
      <h3 className="mt-3 text-[16px] font-bold leading-snug text-ink">
        <Link href={`/operators/${op.slug}`} className="after:absolute after:inset-0 after:rounded-2xl focus-visible:after:outline-2 focus-visible:after:outline-peri">{op.name}</Link>
      </h3>
      {op.gateways.length > 0 && (
        <ul className="mt-2 flex flex-wrap gap-1" aria-label="Gateways">
          {op.gateways.map(g => <li key={g} className="board rounded-md bg-ice px-1.5 py-0.5 text-[13px] font-semibold tracking-[.06em] text-navy">{g}</li>)}
        </ul>
      )}
      {op.shipments != null && <p className="mt-2 text-[13px] text-mute"><span className="num text-[15px] font-semibold text-ink">{op.shipments.toLocaleString('en-GB')}</span> Links {op.shipments === 1 ? 'shipment' : 'shipments'} in the last 12 months</p>}
      <p className="mt-2.5 flex items-start gap-1.5 text-[13px] text-mute"><Icon name="pin" size={14} className="mt-0.5 shrink-0" /><span className="min-w-0">{op.location}</span></p>
      <div className="mt-auto pt-4">
        {airline && op.prefix && (
          <div className="mb-3 flex items-center justify-between gap-2 border-t border-line pt-3 text-[13px]">
            <span className="text-mute">AWB prefix <span className="num text-[15px] font-semibold text-ink">{op.prefix}</span></span>
            <Link href={trackHref(op.prefix)} className="relative z-10 font-semibold text-navy hover:text-red">Track an air waybill</Link>
          </div>
        )}
        <div className="flex items-center justify-between gap-2 text-[13px]">
          <span className="inline-flex items-center gap-1.5 font-semibold text-navy transition group-hover:text-red">See details<Icon name="arrowRight" size={15} className="transition group-hover:translate-x-0.5" /></span>
          {op.fictional && <span title="Invented placeholder entry for demonstration" className="text-[12px] text-mute underline decoration-dotted underline-offset-2">Sample entry</span>}
        </div>
      </div>
    </article>
  );
}

export function OperatorCardSkeleton() {
  return (
    <div className="rounded-2xl border border-line bg-white p-5">
      <div className="skel h-12 w-14 rounded-xl" />
      <div className="skel mt-4 h-5 w-3/4" />
      <div className="skel mt-3 h-4 w-1/2" />
      <div className="skel mt-2 h-4 w-2/3" />
      <div className="skel mt-6 h-4 w-24" />
    </div>
  );
}
