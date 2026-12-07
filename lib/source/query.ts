/**
 * Parses URL query strings into typed source queries. Shared by route handlers (URLSearchParams)
 * and server pages (the awaited `searchParams` object), so both read the URL the same way.
 */
import type { Direction, FlightKind, FlightQuery, FlightStatus, OperatorCategory, OperatorQuery } from '../types';
import { FLIGHT_STATUSES, OPERATOR_CATEGORIES } from '../types';
import { isIata } from '../gateways';
import { isDateStr } from '../time';

export type ParamsInput = URLSearchParams | Record<string, string | string[] | undefined>;

/** Normalises a page's `searchParams` object (or URLSearchParams) to URLSearchParams. */
export function toSearchParams(input: ParamsInput): URLSearchParams {
  if (input instanceof URLSearchParams) return input;
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(input)) {
    if (Array.isArray(v)) v.forEach(x => sp.append(k, x));
    else if (v != null) sp.set(k, v);
  }
  return sp;
}

const intParam = (v: string | null) => {
  const n = Number(v);
  return Number.isFinite(n) && n >= 1 ? Math.floor(n) : 1;
};

/**
 * /api/flights params: dir=arr|dep (default arr), gateway=<any 3-letter IATA code>, date=YYYY-MM-DD, kind=freighter|belly,
 * airline=EK, q, consol=1, status=Delayed,Landed (comma-separated, case-insensitive), upcoming=1, page.
 * Unknown / invalid values are ignored rather than rejected.
 */
export function parseFlightQuery(input: ParamsInput): FlightQuery {
  const sp = toSearchParams(input);
  const dir: Direction = sp.get('dir') === 'dep' ? 'dep' : 'arr';
  const gw = sp.get('gateway')?.toUpperCase();
  const kind = sp.get('kind');
  const statuses = (sp.get('status') ?? '')
    .split(',')
    .map(s => FLIGHT_STATUSES.find(x => x.toLowerCase() === s.trim().toLowerCase()))
    .filter((s): s is FlightStatus => !!s);
  const date = sp.get('date');
  const truthy = (k: string) => ['1', 'true', 'yes'].includes((sp.get(k) ?? '').toLowerCase());
  return {
    dir,
    gateway: isIata(gw) ? gw : undefined,
    date: isDateStr(date) ? date : undefined,
    kind: kind === 'freighter' || kind === 'belly' ? (kind as FlightKind) : undefined,
    airline: sp.get('airline')?.trim().toUpperCase() || undefined,
    q: sp.get('q')?.trim().slice(0, 60) || undefined,
    consol: truthy('consol'),
    status: statuses.length ? statuses : undefined,
    upcoming: truthy('upcoming'),
    page: intParam(sp.get('page')),
  };
}

/** /api/operators params: q, category (exact name, case-insensitive), gateway, page. */
export function parseOperatorQuery(input: ParamsInput): OperatorQuery {
  const sp = toSearchParams(input);
  const cat = sp.get('category')?.trim().toLowerCase();
  const gw = sp.get('gateway')?.toUpperCase();
  return {
    q: sp.get('q')?.trim().slice(0, 60) || undefined,
    category: OPERATOR_CATEGORIES.find(c => c.toLowerCase() === cat) as OperatorCategory | undefined,
    gateway: isIata(gw) ? gw : undefined,
    page: intParam(sp.get('page')),
  };
}
