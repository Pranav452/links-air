import { ButtonLink, Container, EmptyState } from '@/components/ui';

export default function NotFound() {
  return (
    <Container className="py-16">
      <EmptyState icon="search" title="Operator not found" body="This entry does not exist in the directory." action={<ButtonLink href="/operators" variant="outline" icon="arrowRight">Browse operators</ButtonLink>} />
    </Container>
  );
}
