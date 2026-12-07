import { Container, Skeleton } from '@/components/ui';

/** Shared by /track and /track/[ref]: hero with status strip, then route + facts columns. */
export default function Loading() {
  return (
    <>
      <section className="bg-deep">
        <Container className="pt-10 pb-12 sm:pt-12 sm:pb-16">
          <Skeleton dark className="h-3 w-28" />
          <Skeleton dark className="mt-4 h-10 w-2/3 max-w-[420px]" />
          <div className="mt-8 flex flex-wrap gap-10">
            <Skeleton dark className="h-10 w-44" />
            <Skeleton dark className="h-10 w-52" />
          </div>
        </Container>
      </section>
      <Container className="py-10">
        <div role="status" aria-label="Loading" className="grid gap-6 lg:grid-cols-[1.35fr_1fr]">
          <div className="grid gap-6">
            <div className="rounded-2xl border border-line bg-white p-6"><Skeleton className="h-5 w-40" /><Skeleton className="mt-6 h-16 w-full" /><Skeleton className="mt-4 h-28 w-full" /></div>
            <div className="rounded-2xl border border-line bg-white p-6"><Skeleton className="h-5 w-32" />{Array.from({ length: 5 }, (_, i) => <Skeleton key={i} className="mt-4 h-10 w-full" />)}</div>
          </div>
          <div className="rounded-2xl border border-line bg-white p-6"><Skeleton className="h-5 w-36" />{Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="mt-4 h-8 w-full" />)}</div>
        </div>
      </Container>
    </>
  );
}
