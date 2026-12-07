import type { Metadata } from 'next';
import { ComingSoon, PageHero } from '@/components/ui';

export const metadata: Metadata = { title: 'Cookie notice' };

export default function Page() {
  return (
    <>
      <PageHero eyebrow="Legal" title="Cookie notice" crumbs={[{ label: 'Home', href: '/' }, { label: 'Cookie notice' }]} />
      <ComingSoon title="Text to be provided" body="The legal text has to be supplied and approved by Links before launch." />
    </>
  );
}
