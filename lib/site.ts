/**
 * Site-wide identity and navigation. Company contact details are PLACEHOLDERS:
 * do not replace them with guessed values — get the real ones confirmed by Links first.
 */

/**
 * The ONE place the site clock is configured. Every server and client formatter, the sample
 * generator and the "times in …" labels read it from here. Set NEXT_PUBLIC_SITE_TIME_ZONE to any
 * IANA zone (default Asia/Kolkata); an invalid value falls back to the default.
 */
const DEFAULT_TZ = 'Asia/Kolkata';
function validZone(z: string | undefined): string {
  const v = z?.trim();
  if (!v) return DEFAULT_TZ;
  try { new Intl.DateTimeFormat('en-US', { timeZone: v }); return v; } catch { return DEFAULT_TZ; }
}
export const SITE_TIME_ZONE = validZone(process.env.NEXT_PUBLIC_SITE_TIME_ZONE);

/** Short zone label derived via Intl, e.g. "IST", "GST", "CET" (falls back to "GMT+5:30"). */
export function siteTzLabel(at: number | Date = Date.now()): string {
  const d = at instanceof Date ? at : new Date(at);
  let fallback = '';
  for (const loc of ['en-US', 'en-GB', 'en-IN', 'en-AU']) {
    try {
      const name = new Intl.DateTimeFormat(loc, { timeZone: SITE_TIME_ZONE, timeZoneName: 'short' }).formatToParts(d).find(p => p.type === 'timeZoneName')?.value;
      if (!name) continue;
      if (!/^(GMT|UTC)[+-−]/.test(name)) return name;
      fallback ||= name;
    } catch { /* try next locale */ }
  }
  return fallback || SITE_TIME_ZONE;
}

export const SITE = {
  name: 'Links Air Import',
  shortName: 'Links',
  tagline: 'Air import consolidation from anywhere in the world, followed from origin to door.',
  description:
    'Links air import: weekly consol services from origins worldwide into Links destination airports, a cargo flight board for those gateways, and shipment tracking by air waybill, house bill or flight.',
  company: {
    // TODO: confirm — legal entity name for the footer.
    legalName: 'Links (legal entity to be confirmed)',
    // TODO: confirm — import desk mailbox.
    email: 'air-import@example.com',
    // TODO: confirm — import desk phone.
    phone: '+00 000 000 0000',
    // TODO: confirm — office address.
    address: ['Address to be confirmed'],
    // TODO: confirm — opening hours.
    hours: 'Mon–Fri, hours to be confirmed',
    /** True while the values above are placeholders; UI can flag them. */
    placeholder: true,
  },
} as const;

export interface NavItem { label: string; href: string; description?: string }

export const NAV: NavItem[] = [
  { label: 'Flights', href: '/flights', description: 'Cargo flight board for Links gateways' },
  { label: 'Track', href: '/track', description: 'Air waybill, house bill or flight' },
  { label: 'Consol', href: '/consol', description: 'Weekly Links consol services by origin' },
  { label: 'Operators', href: '/operators', description: 'Airlines, handlers, brokers and more' },
  { label: 'Contact', href: '/contact', description: 'Talk to the import desk' },
];

export const LEGAL_NAV: NavItem[] = [
  { label: 'Privacy', href: '/privacy' },
  { label: 'Cookies', href: '/cookies' },
  { label: 'Terms', href: '/terms' },
];
