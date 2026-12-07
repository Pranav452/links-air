import { Container, EmptyState, ButtonLink } from '@/components/ui';
import { TrackBox } from '@/components/TrackBox';

export default function NotFound() {
  return (
    <Container className="py-12 sm:py-16">
      <EmptyState icon="search" title="We could not find that shipment" body="The number is valid, but it is not on our import board. Check it against the waybill, or try the house bill or flight number instead."
        action={<ButtonLink href="/track" variant="outline" icon="arrowRight">Back to tracking</ButtonLink>} />
      <div className="mx-auto mt-8 max-w-2xl"><TrackBox /></div>
    </Container>
  );
}
