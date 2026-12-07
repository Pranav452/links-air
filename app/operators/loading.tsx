import { Container, Skeleton } from '@/components/ui';
import { Skeletons } from '@/components/operators/OperatorsBrowser';

export default function Loading() {
  return (
    <>
      <section className="bg-deep">
        <Container className="pt-10 pb-12 sm:pt-12 sm:pb-16">
          <Skeleton dark className="h-3 w-28" />
          <Skeleton dark className="mt-4 h-10 w-2/3 max-w-[520px]" />
          <Skeleton dark className="mt-4 h-4 w-full max-w-[560px]" />
          <Skeleton dark className="mt-7 h-14 w-full max-w-2xl rounded-xl" />
        </Container>
      </section>
      <Container className="py-10 sm:py-12">
        <div className="flex flex-wrap gap-2">{Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-10 w-28 rounded-xl" />)}</div>
        <Skeleton className="mt-5 h-11 w-72 rounded-xl" />
        <div className="mt-6"><Skeletons /></div>
      </Container>
    </>
  );
}
