'use client';
/**
 * Site header: deep utility bar (gateway chips, sample-data pill, language) + sticky white main nav
 * with active state, red "Track shipment" CTA and a mobile menu.
 *   <SiteHeader sample={isSample} />   // rendered once by app/layout.tsx
 */
import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { NAV, siteTzLabel } from '@/lib/site';
import type { GatewayInfo } from '@/lib/types';
import { FastLink } from './FastLink';
import { Icon } from './icons';

const isActive = (path: string, href: string) => path === href || path.startsWith(`${href}/`);

export function SiteHeader({ sample, gateways }: { sample: boolean; gateways: GatewayInfo[] }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  useEffect(() => { setOpen(false); }, [path]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  return (
    <>
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[60] focus:rounded-lg focus:bg-white focus:px-3 focus:py-2 focus:text-navy">Skip to content</a>
      {/* utility bar */}
      <div className="bg-deep text-[12px] text-pale">
        <div className="mx-auto flex h-9 w-full max-w-[1200px] items-center justify-between gap-3 px-4 sm:px-6">
          {gateways.length > 0 ? (
          <nav aria-label="Gateways" className="flex min-w-0 items-center gap-1">
            <span className="lbl mr-1 hidden !text-[11px] !text-pale/70 sm:inline">Gateways</span>
            {gateways.map(g => (
              <Link key={g.code} href={`/flights?gateway=${g.code}`} title={`${g.city}, ${g.country}`}
                className="board rounded-md px-1.5 py-0.5 text-[13px] font-semibold tracking-[.08em] text-pale transition hover:bg-white/10 hover:text-white">
                {g.code}
              </Link>
            ))}
          </nav>
          ) : <span />}
          <div className="flex shrink-0 items-center gap-2.5">
            {sample && (
              <span title="Schedules, loads and shipments on this site are generated sample data" className="inline-flex h-[22px] items-center gap-1.5 rounded-full bg-warnbg px-2.5 text-[11px] font-bold text-warn">
                <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden />Sample data
              </span>
            )}
            <span className="text-[11px] text-pale/70" title="All times on this site use this time zone">Times in {siteTzLabel()}</span>
            <span className="board text-[13px] font-semibold tracking-[.12em] text-pale" aria-label="Language: English">EN</span>
          </div>
        </div>
      </div>

      {/* main nav */}
      <header className="sticky top-0 z-50 border-b border-line bg-white/95 backdrop-blur supports-[backdrop-filter]:bg-white/85">
        <div className="mx-auto flex h-16 w-full max-w-[1200px] items-center justify-between gap-4 px-4 sm:px-6">
          <Link href="/" aria-label="Links Air Import — home" className="flex shrink-0 items-center gap-3">
            <Image src="/links-logo.png" alt="Links" width={2022} height={1020} preload sizes="80px" className="h-9 w-auto" />
            <span className="hidden border-l border-line pl-3 leading-tight lg:block">
              <span className="lbl block !text-[11px]">Air cargo</span>
              <span className="block font-display text-[14px] font-semibold text-ink">Import</span>
            </span>
          </Link>

          <nav aria-label="Main" className="hidden items-center gap-1 md:flex">
            {NAV.map(n => {
              const on = isActive(path, n.href);
              return (
                <FastLink key={n.href} href={n.href} aria-current={on ? 'page' : undefined}
                  className={`relative rounded-lg px-3 py-2 text-[15px] font-semibold transition ${on ? 'text-navy' : 'text-ink/75 hover:bg-ice hover:text-ink'}`}>
                  {n.label}
                  {on && <span className="absolute inset-x-3 -bottom-[13px] h-[3px] rounded-full bg-red" aria-hidden />}
                </FastLink>
              );
            })}
          </nav>

          <div className="flex items-center gap-2">
            <FastLink href="/track" className="hidden h-10 items-center gap-2 rounded-xl bg-red px-4 text-[14px] font-semibold text-white shadow-[0_6px_16px_rgba(211,58,53,.25)] transition hover:bg-[#bf2f2a] sm:inline-flex">
              <Icon name="search" size={16} />Track shipment
            </FastLink>
            <button type="button" onClick={() => setOpen(o => !o)} aria-expanded={open} aria-controls="mobile-menu" aria-label={open ? 'Close menu' : 'Open menu'}
              className="grid h-10 w-10 place-items-center rounded-xl border border-line text-ink md:hidden">
              <Icon name={open ? 'close' : 'menu'} size={20} />
            </button>
          </div>
        </div>

        {open && (
          <div id="mobile-menu" className="border-t border-line bg-white shadow-[0_18px_30px_rgba(15,21,66,.12)] md:hidden">
            <nav aria-label="Mobile" className="mx-auto flex max-w-[1200px] flex-col px-4 py-3">
              {NAV.map(n => {
                const on = isActive(path, n.href);
                return (
                  <Link key={n.href} href={n.href} aria-current={on ? 'page' : undefined}
                    className={`flex items-center justify-between rounded-xl px-3 py-3 ${on ? 'bg-mist text-navy' : 'text-ink hover:bg-ice'}`}>
                    <span>
                      <span className="block text-[16px] font-semibold">{n.label}</span>
                      {n.description && <span className="block text-[13px] text-mute">{n.description}</span>}
                    </span>
                    <Icon name="chevronRight" size={18} className="text-mute" />
                  </Link>
                );
              })}
              <Link href="/track" className="mt-2 inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-red text-[15px] font-semibold text-white">
                <Icon name="search" size={16} />Track shipment
              </Link>
            </nav>
          </div>
        )}
      </header>
    </>
  );
}
