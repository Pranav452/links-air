import { Container, EmptyState, ButtonLink } from '@/components/ui';

export default function FlightNotFound() {
  return (
    <Container className="py-16 sm:py-24">
      <EmptyState icon="plane" title="Flight not found"
        body="This flight is not on the board. Flight records cover a few days around today; the link may be old or mistyped."
        action={<ButtonLink href="/flights" variant="red" icon="arrowRight">Open the flight board</ButtonLink>} />
    </Container>
  );
}
