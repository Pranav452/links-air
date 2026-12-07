import { initials } from './meta';

/** IATA code tile (navy) for airlines, initials monogram for everyone else. */
export function OperatorAvatar({ name, iata, size = 'md' }: { name: string; iata?: string; size?: 'md' | 'lg' }) {
  const dim = size === 'lg' ? 'h-16 w-20 text-[30px] rounded-2xl' : 'h-12 w-14 text-[21px] rounded-xl';
  if (iata) return <span aria-hidden className={`board grid shrink-0 place-items-center bg-deep font-bold tracking-[.06em] text-white ${dim}`}>{iata}</span>;
  return <span aria-hidden className={`board grid shrink-0 place-items-center bg-mist font-bold tracking-[.04em] text-navy ${dim}`}>{initials(name)}</span>;
}
