'use client';
import { useEffect } from 'react';
import { Container, Notice } from '@/components/ui';

export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => { console.error(error); }, [error]);
  return (
    <Container className="py-16">
      <Notice tone="bad">
        <strong>Data temporarily unavailable.</strong> We could not load this page just now, usually because the shipment
        records are briefly out of reach. Please try again in a minute.
      </Notice>
      <button type="button" onClick={reset} className="mt-5 inline-flex h-11 items-center rounded-xl bg-navy px-5 text-[15px] font-semibold text-white hover:bg-deep">Try again</button>
    </Container>
  );
}
