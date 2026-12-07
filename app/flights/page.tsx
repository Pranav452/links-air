import type { Metadata } from 'next';
import { connection } from 'next/server';
import type { FlightListResponse } from '@/lib/types';
import { capabilities, parseFlightQuery, source, toSearchParams } from '@/lib/source';
import { siteToday } from '@/lib/time';
import { siteTzLabel } from '@/lib/site';
import { Container, PageHero } from '@/components/ui';
import { FlightsClient } from '@/components/flights/FlightsClient';
import { flightKey } from '@/components/flights/key';

export const metadata: Metadata = {
  title: 'Cargo flights',
  description: 'Cargo flight board for the Links destination airports: freighter and belly arrivals and departures, with Links consol flights flagged.',
};

export default async function FlightsPage({ searchParams }: PageProps<'/flights'>) {
  await connection(); // time-based data: "now", statuses, today's board
  const sp = toSearchParams(await searchParams);
  const q = parseFlightQuery(sp);
  const explicitPage = sp.has('page');

  // Server-render the same page the client will show first, and hand it over through the SWR cache.
  const [first, gateways] = await Promise.all([source.listFlights({ ...q, pageSize: 20 }), source.listGateways()]);
  const fallback: Record<string, FlightListResponse> = {};
  if (explicitPage) {
    fallback[flightKey(sp, first.page)] = first;
  } else {
    fallback[flightKey(sp, null)] = first;
    if (first.nowPage && first.nowPage > 1) {
      fallback[flightKey(sp, first.nowPage)] = await source.listFlights({ ...q, page: first.nowPage, pageSize: 20 });
    }
  }

  return (
    <>
      <PageHero
        eyebrow="Flights"
        title="Cargo flight board"
        intro={capabilities.mode === 'live'
          ? <>Flights carrying Links air imports into Links destination airports, from Links shipment records. Dates in {siteTzLabel()}; times appear when known. Flights carrying Links consol air waybills are flagged.</>
          : <>Freighter and passenger-belly arrivals and departures at Links destination airports, times in {siteTzLabel()}. Flights carrying Links consol air waybills are flagged.</>}
        crumbs={[{ label: 'Home', href: '/' }, { label: 'Flights' }]}
      />
      <div className="bg-white">
        <Container className="pt-8 pb-14 sm:pt-10 sm:pb-16">
          <FlightsClient fallback={fallback} today={siteToday()} gateways={gateways} />
        </Container>
      </div>
    </>
  );
}
