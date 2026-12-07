import { Container, Skeleton } from '@/components/ui';

export default function Loading() {
  return (
    <>
      <section className="bg-deep">
        <Container className="pt-10 pb-12 sm:pt-12 sm:pb-16">
          <Skeleton dark className="h-3 w-40" />
          <div className="mt-6 flex items-center gap-4"><Skeleton dark className="h-16 w-20 rounded-2xl" /><Skeleton dark className="h-10 w-1/2 max-w-[420px]" /></div>
          <Skeleton dark className="mt-6 h-6 w-48" />
        </Container>
      </section>
      <Container className="grid gap-6 py-10 lg:grid-cols-[1.4fr_1fr]">
        <div className="rounded-2xl border border-line bg-white p-6"><Skeleton className="h-4 w-24" /><Skeleton className="mt-4 h-4 w-full" /><Skeleton className="mt-2 h-4 w-5/6" /><Skeleton className="mt-6 h-12 w-full" /></div>
        <div className="rounded-2xl border border-line bg-white p-6"><Skeleton className="h-4 w-24" /><Skeleton className="mt-4 h-5 w-2/3" /><Skeleton className="mt-3 h-5 w-3/4" /></div>
      </Container>
    </>
  );
}
