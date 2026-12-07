import { Container, Skeleton } from '@/components/ui';

export default function Loading() {
  return (
    <>
      <section className="bg-deep">
        <Container className="pt-10 pb-12 sm:pt-12 sm:pb-16">
          <Skeleton dark className="h-3 w-28" />
          <Skeleton dark className="mt-4 h-10 w-2/3 max-w-[520px]" />
          <Skeleton dark className="mt-4 h-4 w-full max-w-[560px]" />
        </Container>
      </section>
      <Container className="grid gap-6 py-10 lg:grid-cols-[1.35fr_1fr]">
        <div className="rounded-2xl border border-line bg-white p-6">
          <Skeleton className="h-5 w-32" />
          <div className="mt-5 grid gap-4 sm:grid-cols-2">{Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-11 rounded-xl" />)}</div>
          <Skeleton className="mt-4 h-28 rounded-xl" />
        </div>
        <div className="rounded-2xl border border-line bg-white p-6">
          <Skeleton className="h-5 w-40" />
          {Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="mt-5 h-10 w-full" />)}
        </div>
      </Container>
    </>
  );
}
