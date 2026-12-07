import type { Metadata } from 'next';
import { capabilities, parseOperatorQuery, source } from '@/lib/source';
import { Container, PageHero, SearchInput } from '@/components/ui';
import { OperatorsBrowser } from '@/components/operators/OperatorsBrowser';

export const metadata: Metadata = { title: 'Operators', description: 'Airlines, GSAs, handling agents, customs brokers, forwarders, hauliers and authorities at Links cargo gateways.' };

export default async function OperatorsPage({ searchParams }: PageProps<'/operators'>) {
  const sp = await searchParams;
  const q = parseOperatorQuery(sp);
  const [initial, gateways] = await Promise.all([source.listOperators({ ...q, pageSize: 20 }), source.listGateways()]);
  // Same key the client derives from the URL (see OperatorsBrowser), so SWR starts from the server data.
  const keyParams = new URLSearchParams();
  for (const k of ['q', 'category', 'gateway', 'page']) {
    const v = sp[k];
    const s = Array.isArray(v) ? v[0] : v;
    if (s) keyParams.set(k, s);
  }
  const qs = keyParams.toString();
  const initialKey = qs ? `/api/operators?${qs}` : '/api/operators';

  return (
    <>
      <PageHero
        eyebrow="Operators"
        title="Who is who at our gateways"
        intro={capabilities.directory === 'airlines' ? 'Airlines that carried Links air imports in the last 12 months, and the Links offices that handle them.' : 'Airlines, GSAs, ground handlers, customs brokers, forwarders, couriers, hauliers, authorities and the Links offices: the cargo community behind every import.'}
        crumbs={[{ label: 'Home', href: '/' }, { label: 'Operators' }]}
      >
        <SearchInput onDark label="Search operators" placeholder="Search operators, airlines, IATA codes…" className="h-14 max-w-2xl text-[17px]" />
      </PageHero>
      <Container className="py-10 sm:py-12">
        <OperatorsBrowser initial={initial} initialKey={initialKey} gateways={gateways} />
      </Container>
    </>
  );
}
