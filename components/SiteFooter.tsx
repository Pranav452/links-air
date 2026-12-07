/**
 * Site footer (server component): brand block, navigation, gateways, company contact block
 * from lib/site.ts (placeholders flagged), legal row.
 *   <SiteFooter sample={isSample} />
 */
import Image from 'next/image';
import Link from 'next/link';
import { LEGAL_NAV, NAV, SITE } from '@/lib/site';
import type { GatewayInfo } from '@/lib/types';
import { Icon } from './icons';

export function SiteFooter({ sample, gateways }: { sample: boolean; gateways: GatewayInfo[] }) {
  const c = SITE.company;
  return (
    <footer className="on-dark bg-deep text-pale">
      <div className="mx-auto grid w-full max-w-[1200px] gap-10 px-4 py-14 sm:px-6 md:grid-cols-2 lg:grid-cols-[1.3fr_.8fr_.8fr_1.1fr]">
        <div>
          <Link href="/" aria-label="Links Air Import — home" className="inline-flex rounded-xl bg-white px-3 py-2">
            <Image src="/links-logo.png" alt="Links" width={2022} height={1020} sizes="90px" className="h-9 w-auto" />
          </Link>
          <p className="mt-4 max-w-sm text-[14px] leading-relaxed">{SITE.tagline}</p>
          {sample && (
            <p className="mt-4 inline-flex items-start gap-2 rounded-xl bg-white/5 px-3 py-2 text-[12.5px] text-pale">
              <Icon name="info" size={16} className="mt-px text-[#F5C26B]" />
              Flights, loads, shipments and most directory entries are generated sample data.
            </p>
          )}
        </div>

        <div>
          <h2 className="lbl !text-pale/70">Explore</h2>
          <ul className="mt-3 space-y-2 text-[14px]">
            {NAV.map(n => <li key={n.href}><Link href={n.href} className="hover:text-white">{n.label}</Link></li>)}
          </ul>
        </div>

        <div>
          <h2 className="lbl !text-pale/70">Gateways</h2>
          <ul className="mt-3 space-y-2 text-[14px]">
            {gateways.map(g => (
              <li key={g.code}><Link href={`/flights?gateway=${g.code}`} className="hover:text-white"><span className="board mr-2 font-semibold tracking-[.08em] text-white">{g.code}</span>{g.city}</Link></li>
            ))}
          </ul>
        </div>

        <div>
          <h2 className="lbl !text-pale/70">Import desk</h2>
          <address className="mt-3 space-y-2.5 text-[14px] not-italic">
            <p className="font-semibold text-white">{c.legalName}</p>
            <p className="flex items-start gap-2"><Icon name="pin" size={16} className="mt-0.5 text-peri" /><span>{c.address.join(', ')}</span></p>
            <p className="flex items-center gap-2"><Icon name="mail" size={16} className="text-peri" /><a href={`mailto:${c.email}`} className="hover:text-white">{c.email}</a></p>
            <p className="flex items-center gap-2"><Icon name="phone" size={16} className="text-peri" /><span className="num">{c.phone}</span></p>
            <p className="flex items-center gap-2"><Icon name="clock" size={16} className="text-peri" /><span>{c.hours}</span></p>
          </address>
          {c.placeholder && <p className="mt-3 text-[12px] text-pale/70">Contact details are placeholders until confirmed.</p>}
        </div>
      </div>

      <div className="border-t border-white/10">
        <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-3 px-4 py-5 text-[13px] sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p>© {new Date().getFullYear()} {SITE.shortName}. All rights reserved.</p>
          <nav aria-label="Legal" className="flex gap-5">
            {LEGAL_NAV.map(n => <Link key={n.href} href={n.href} className="hover:text-white">{n.label}</Link>)}
          </nav>
        </div>
      </div>
    </footer>
  );
}
