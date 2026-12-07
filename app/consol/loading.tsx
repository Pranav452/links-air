import { Container, Skeleton } from '@/components/ui';

export default function Loading() {
  return (
    <>
      <section className="bg-deep">
        <Container className="pt-10 pb-12 sm:pt-12 sm:pb-16">
          <Skeleton dark className="h-3 w-24" />
          <Skeleton dark className="mt-4 h-10 w-3/4 max-w-[560px]" />
          <Skeleton dark className="mt-4 h-4 w-full max-w-[560px]" />
        </Container>
      </section>
      <Container className="py-10">
        <div className="flex gap-2 overflow-hidden">{Array.from({ length: 7 }, (_, i) => <Skeleton key={i} className="h-10 w-24 shrink-0 !rounded-xl" />)}</div>
        <div role="status" aria-label="Loading" className="mt-6 grid gap-5 lg:grid-cols-2">
          {Array.from({ length: 4 }, (_, i) => (
            <div key={i} className="rounded-2xl border border-line bg-white p-6">
              <Skeleton className="h-3 w-32" /><Skeleton className="mt-4 h-8 w-56" />
              <div className="mt-4 flex gap-1">{Array.from({ length: 7 }, (_, d) => <Skeleton key={d} className="h-8 flex-1" />)}</div>
              <Skeleton className="mt-4 h-12 w-full" /><Skeleton className="mt-3 h-20 w-full" />
            </div>
          ))}
        </div>
      </Container>
    </>
  );
}
