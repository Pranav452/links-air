'use client';
/**
 * next/link that starts navigating on mousedown (NextFaster pattern) — saves ~100 ms per click.
 * Keeps default prefetching; keyboard, modifier-clicks and middle-clicks behave like a normal link.
 */
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { ComponentProps, MouseEvent } from 'react';

export function FastLink({ href, onMouseDown, ...props }: ComponentProps<typeof Link> & { href: string }) {
  const router = useRouter();
  const down = (e: MouseEvent<HTMLAnchorElement>) => {
    onMouseDown?.(e);
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const url = new URL(href, window.location.href);
    if (url.origin !== window.location.origin) return;
    e.preventDefault();
    router.push(href);
  };
  return <Link href={href} onMouseDown={down} {...props} />;
}
