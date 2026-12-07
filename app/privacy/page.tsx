import type { Metadata } from 'next';
import { ComingSoon, PageHero } from '@/components/ui';

export const metadata: Metadata = { title: 'Privacy notice' };

export default function Page() {
  return (
    <>
      <PageHero eyebrow="Legal" title="Privacy notice" crumbs={[{ label: 'Home', href: '/' }, { label: 'Privacy notice' }]} />
      <ComingSoon title="Text to be provided" body="The legal text has to be supplied and approved by Links before launch." />
    </>
  );
}
