import { Container, PageSkeleton, Skeleton } from '@/components/ui';

/** Root fallback (home and any route without its own loading.tsx). */
export default function Loading() {
  return (
    <>
      <PageSkeleton variant="cards" />
      <Container className="pb-12"><Skeleton className="h-64 w-full rounded-2xl" /></Container>
      <span className="sr-only">Loading…</span>
    </>
  );
}
