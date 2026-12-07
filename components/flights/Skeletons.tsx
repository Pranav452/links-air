/** Loading placeholders matching the final /flights and /flights/[id] layouts (server-safe). */
import { Container, Skeleton } from '@/components/ui';

export function BoardSkeleton({ rowsOnly = false }: { rowsOnly?: boolean }) {
  return (
    <div role="status" aria-label="Loading flights">
      {!rowsOnly && (
        <>
          <div className="flex gap-8 border-b border-line pb-3"><Skeleton className="h-8 w-32" /><Skeleton className="h-8 w-36" /></div>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-[repeat(4,minmax(0,1fr))_auto]">
            {Array.from({ length: 4 }, (_, i) => <div key={i} className="space-y-2"><Skeleton className="h-4 w-20" /><Skeleton className="h-[52px] !rounded-none" /></div>)}
            <Skeleton className="h-[52px] w-full !rounded-none self-end lg:w-[52px]" />
          </div>
          <Skeleton className="mt-4 h-5 w-28" />
          <Skeleton className="mt-8 h-4 w-40" />
        </>
      )}
      <div className="mt-4 flex flex-col gap-4">
        <Skeleton className="h-7 w-40" />
        {Array.from({ length: 6 }, (_, r) => (
          <div key={r} className="grid border border-line bg-white md:grid-cols-[minmax(0,1.2fr)_minmax(0,.8fr)_minmax(0,1.6fr)]">
            <div className="flex items-center justify-between gap-4 px-5 py-6 sm:px-7">
              <div className="space-y-2"><Skeleton className="h-9 w-16" /><Skeleton className="h-4 w-10" /></div>
              <Skeleton className="h-6 flex-1" />
              <div className="space-y-2"><Skeleton className="h-9 w-16" /><Skeleton className="ml-auto h-4 w-10" /></div>
            </div>
            <div className="flex items-center justify-center border-t border-line px-5 py-4 md:border-l md:border-t-0"><Skeleton className="h-6 w-32" /></div>
            <div className="flex items-center justify-between gap-3 border-t border-line px-5 py-5 sm:px-7 md:border-l md:border-t-0">
              <div className="flex gap-2"><Skeleton className="h-6 w-16 rounded-full" /><Skeleton className="h-6 w-24 rounded-full" /></div>
              <Skeleton className="h-11 w-36 !rounded-none" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function FlightsPageSkeleton() {
  return (
    <>
      <section className="bg-deep">
        <Container className="pt-10 pb-12 sm:pt-12 sm:pb-16">
          <Skeleton dark className="h-3 w-24" />
          <Skeleton dark className="mt-4 h-10 w-2/3 max-w-[460px]" />
          <Skeleton dark className="mt-4 h-4 w-full max-w-[560px]" />
        </Container>
      </section>
      <div className="bg-white"><Container className="pt-8 pb-14 sm:pt-10"><BoardSkeleton /></Container></div>
    </>
  );
}

export function FlightDetailSkeleton() {
  return (
    <>
      <section className="bg-deep">
        <Container className="pt-10 pb-12 sm:pt-12 sm:pb-16">
          <Skeleton dark className="h-3 w-48" />
          <div className="mt-6 flex items-center gap-4"><Skeleton dark className="h-12 w-14" /><Skeleton dark className="h-10 w-56" /></div>
          <Skeleton dark className="mt-4 h-4 w-72 max-w-full" />
          <Skeleton dark className="mt-7 h-36 w-full rounded-2xl" />
        </Container>
      </section>
      <Container className="grid gap-5 py-10 lg:grid-cols-2">
        <Skeleton className="h-72 rounded-2xl" />
        <Skeleton className="h-72 rounded-2xl" />
        <Skeleton className="h-48 rounded-2xl lg:col-span-2" />
      </Container>
    </>
  );
}
