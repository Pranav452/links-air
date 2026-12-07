import type { Metadata } from 'next';
import { ComingSoon, PageHero } from '@/components/ui';

export const metadata: Metadata = { title: 'Terms of use' };

export default function Page() {
  return (
    <>
      <PageHero eyebrow="Legal" title="Terms of use" crumbs={[{ label: 'Home', href: '/' }, { label: 'Terms of use' }]} />
      <ComingSoon title="Text to be provided" body="The legal text has to be supplied and approved by Links before launch." />
    </>
  );
}
