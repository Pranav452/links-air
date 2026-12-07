import type { OperatorCategory } from '@/lib/types';
import type { IconName } from '@/components/icons';

export const CATEGORY_ICON: Record<OperatorCategory, IconName> = {
  Airline: 'plane',
  'GSA/GSSA': 'building',
  'Handling agent': 'warehouse',
  'Customs broker': 'shield',
  'Freight forwarder': 'box',
  'Express courier': 'pickup',
  Haulier: 'truck',
  Authority: 'building',
  'Links office': 'pin',
};

export function initials(name: string): string {
  const w = name.replace(/[^\p{L}\p{N}\s]/gu, ' ').split(/\s+/).filter(Boolean);
  if (!w.length) return '?';
  return (w.length === 1 ? w[0].slice(0, 2) : w[0][0] + w[1][0]).toUpperCase();
}

/** Link to the track page, pre-filled with an airline's AWB prefix. */
export const trackHref = (prefix: string) => `/track?ref=${encodeURIComponent(prefix)}`;
