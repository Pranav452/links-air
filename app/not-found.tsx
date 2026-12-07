import type { Metadata } from 'next';
import { ButtonLink, Container, PageHero } from '@/components/ui';
import { NAV } from '@/lib/site';
import Link from 'next/link';

export const metadata: Metadata = { title: 'Page not found' };

export default function NotFound() {
  return (
    <>
      <PageHero eyebrow="404" title="This page has not landed." intro="The address may be mistyped, or the page has moved. Try one of these instead." />
      <Container className="py-12">
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {NAV.map(n => (
            <li key={n.href}>
              <Link href={n.href} className="block h-full rounded-2xl border border-line bg-white p-5 transition hover:border-navy">
                <span className="block text-[16px] font-bold text-ink">{n.label}</span>
                <span className="mt-1 block text-[13px] text-mute">{n.description}</span>
              </Link>
            </li>
          ))}
        </ul>
        <div className="mt-8"><ButtonLink href="/" variant="navy" icon="arrowRight">Back to home</ButtonLink></div>
      </Container>
    </>
  );
}
