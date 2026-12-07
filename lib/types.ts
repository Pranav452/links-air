/**
 * Shared domain types and API response contracts for Links Air Import.
 *
 * Conventions
 * - Every timestamp is an ISO 8601 string WITH offset, expressed in the site time zone
 *   (lib/site SITE_TIME_ZONE, default Asia/Kolkata, e.g. "2026-12-02T14:05:00+05:30"). Leg/milestone
 *   times at other airports are also expressed in the site zone so the whole site shows one clock.
 *   Format with lib/format.
 * - Calendar dates are "YYYY-MM-DD" (site-zone calendar).
 * - Weekdays are ISO numbers: 1 = Monday … 7 = Sunday.
 * - List endpoints are server-paginated: page is 1-based, pageSize is 20.
 * - Row DTOs (FlightRow, OperatorRow) are deliberately lighter than detail DTOs.
 * - `timeKnown: false` on a flight, leg, milestone or shipment means the source only knows the DATE
 *   (the ERP stores dates without a time): the ISO value then carries 00:00 site time and the UI must
 *   show the date with "—" / "time TBC", never "00:00".
 */

/* ───────────────────────── reference ───────────────────────── */

/** IATA code of a Links destination airport (gateway). Data, not a fixed list: see DataSource.listGateways(). */
export type GatewayCode = string;

/** A destination airport served by Links, as returned by DataSource.listGateways(). */
export interface GatewayInfo {
  code: GatewayCode;
  city: string;
  country: string;
  /** Inbound cargo flights scheduled today (excluding cancellations); the list is sorted by this, descending. */
  inboundToday: number;
}

export type Region = 'India' | 'Middle East' | 'Asia' | 'Americas' | 'Africa' | 'Europe';

export interface Airport {
  iata: string;
  city: string;
  country: string;
}

export interface AirlineRef {
  /** IATA airline designator, e.g. "EK". Empty string only for an unknown AWB prefix. */
  code: string;
  name: string;
  /** 3-digit IATA air waybill prefix, e.g. "176". */
  prefix: string;
}

/**
 * What the active data source can show. Sample mode simulates everything; live mode (Links ERP air
 * imports) has no departures, knows dates rather than times unless a flight-status API is configured,
 * and never lists other customers' air waybill / house bill numbers.
 */
export interface SourceCapabilities {
  mode: 'sample' | 'live';
  /** Departures board exists. False in live mode (imports only): hide the Departures tab and dep-only controls. */
  departures: boolean;
  /** Real-time status and times are available (simulated in sample mode, flight-status API in live mode). */
  liveStatus: boolean;
  /** Attribution to show where live status is displayed, e.g. "AeroDataBox". */
  liveStatusBy?: string;
  /** Freighter / belly is known for every flight (the "Flight type" filter is only shown when true). */
  flightKinds: boolean;
  /** Operators directory: 'full' (every category, sample) or 'airlines' (real airlines + Links offices). */
  directory: 'full' | 'airlines';
  /** Consol page: weekly 'services' (sample) or real 'lanes' (live). */
  consol: 'services' | 'lanes';
  /** Other MAWB / house bill numbers may be listed to visitors (sample only). */
  listRefs: boolean;
  /** House bill format accepted by the track box: 'links' = "LNK"+7 digits, 'free' = any letters/digits. */
  hawbFormat: 'links' | 'free';
}

/** Links cargo on a flight, as counts only (live mode never lists the waybill numbers). */
export interface LinksLoad {
  /** Import jobs (shipments) on board. */
  shipments: number;
  /** Distinct master air waybills. */
  mawbs: number;
  /** Master air waybills that are consols (more than one job, or carrying house bills). */
  consols: number;
  pieces: number;
  weightKg: number;
}

/* ───────────────────────── flights ───────────────────────── */

/** 'arr' = inbound into a Links gateway, 'dep' = outbound from it. */
export type Direction = 'arr' | 'dep';
/** 'unknown' when the source cannot tell (live ERP data without a flight-status feed). */
export type FlightKind = 'freighter' | 'belly' | 'unknown';

/**
 * Flight status, computed relative to "now".
 * Arrivals:   Scheduled → On time | Delayed → Departed (left origin) → Airborne → Landed → Arrived (cargo at handler)
 *             or Cancelled / Diverted.
 * Departures: Scheduled → On time | Delayed → Departed → Airborne → Landed (at destination) or Cancelled.
 */
export type FlightStatus =
  | 'Scheduled'
  | 'On time'
  | 'Delayed'
  | 'Departed'
  | 'Airborne'
  | 'Landed'
  | 'Arrived'
  | 'Cancelled'
  | 'Diverted';

export const FLIGHT_STATUSES: FlightStatus[] = ['Scheduled', 'On time', 'Delayed', 'Departed', 'Airborne', 'Landed', 'Arrived', 'Cancelled', 'Diverted'];

export interface Flight {
  /** Stable, URL-safe id: `${date}-${dir}-${gateway}-${compactFlightNo}`, e.g. "2026-12-02-arr-BOM-EK9341". */
  id: string;
  direction: Direction;
  /** Links destination airport this board row belongs to. */
  gateway: GatewayCode;
  /** Display form with a space, e.g. "EK 9341". Compare with lib/refs normFlightNo(). */
  flightNo: string;
  airline: AirlineRef;
  /** Origin for arrivals, destination for departures. */
  otherEnd: Airport;
  /** Intermediate stop, if any. */
  via?: Airport;
  aircraft: string;
  kind: FlightKind;
  /** Scheduled time at the gateway: arrival time for 'arr', departure time for 'dep'. */
  sched: string;
  /** Estimated time at the gateway, once known (hidden until a few hours before). */
  est?: string;
  /** Actual time: landing for 'arr', take-off for 'dep'. */
  actual?: string;
  status: FlightStatus;
  /** Ground handler at the gateway (fictional names in sample mode). Empty when unknown. */
  handler: string;
  /** Freighter stand / apron position, when known. */
  stand?: string;
  /** Links consol MAWB numbers on board ("PPP-SSSSSSSS"). Often empty. Arrivals only. Always empty in live mode (see consolCount / links). */
  consolMawbs: string[];
  /** Number of Links consol MAWBs on board (equals consolMawbs.length in sample mode). */
  consolCount: number;
  /** Cargo load in kg: planned flight load (fictional) in sample mode, Links gross weight on board in live mode. */
  cargoKg: number;
  /** Total block time in minutes, from first departure (incl. any via stop) to arrival. 0 when unknown. */
  durationMin: number;
  /** Free-text remark, e.g. "Diverted to DEL". */
  remark?: string;
  /** False when only the date is known (sched carries 00:00 site time; show "—" / "time TBC"). */
  timeKnown: boolean;
  /** Provider of the live status / times, when they come from a flight-status API (show attribution). */
  statusBy?: string;
  /** Origin of the Links cargo when it differs from the flight's own departure airport (otherEnd). */
  cargoOrigin?: Airport;
  /** Links cargo on board as counts (live mode). */
  links?: LinksLoad;
}

/** Light row for boards and lists (GET /api/flights). */
export interface FlightRow {
  id: string;
  direction: Direction;
  gateway: GatewayCode;
  flightNo: string;
  airline: { code: string; name: string };
  otherEnd: Airport;
  via?: Airport;
  aircraft: string;
  kind: FlightKind;
  sched: string;
  est?: string;
  actual?: string;
  /** Scheduled time at the other end (ISO): arrivals = departure at the origin, departures = arrival at the destination. Absent when the source does not know it. */
  otherEndSched?: string;
  status: FlightStatus;
  handler: string;
  /** Number of Links consol MAWBs on board (0 for most flights). */
  consolCount: number;
  cargoKg: number;
  remark?: string;
  /** False when only the date is known: show the date and "—" / "time TBC" instead of a time. */
  timeKnown: boolean;
  /** Provider of live status / times (attribution), e.g. "AeroDataBox". */
  statusBy?: string;
  /** Origin of the Links cargo when it differs from otherEnd (the flight's own departure airport). */
  cargoOrigin?: Airport;
}

export interface FlightQuery {
  dir: Direction;
  gateway?: GatewayCode;
  /** YYYY-MM-DD, defaults to today (site time zone). */
  date?: string;
  kind?: FlightKind;
  /** IATA airline code. */
  airline?: string;
  /** Matches flight number, airline name/code, city, country or IATA. */
  q?: string;
  /** Only flights carrying Links consol MAWBs. */
  consol?: boolean;
  /** One or more statuses (OR). */
  status?: FlightStatus[];
  /** Only flights not yet landed/arrived/cancelled, sorted by expected time. */
  upcoming?: boolean;
  page?: number;
  /** Internal use only; the API always uses 20. */
  pageSize?: number;
}

/** GET /api/flights */
export interface FlightListResponse {
  rows: FlightRow[];
  total: number;
  page: number;
  pageSize: number;
  date: string;
  dir: Direction;
  updatedAt: string;
  /** For today's board: the page holding the first flight due from ~30 min ago onwards. Null otherwise. */
  nowPage: number | null;
  capabilities: SourceCapabilities;
  /**
   * Live mode only. Set when the rows are not "the chosen day":
   * - default view (no date) on a day without Links flights: rows span recent and upcoming days (grouped by date);
   * - `upcoming` with nothing due: rows are the latest past arrivals, newest first ("recent arrivals").
   * Either way the board is never just empty.
   */
  window?: { from: string; to: string };
  /** Facet counts honour every active filter except their own. */
  facets: {
    airlines: { code: string; name: string; count: number }[];
    statuses: { status: FlightStatus; count: number }[];
  };
}

/** GET /api/flights/[id] */
export interface FlightDetailResponse {
  flight: Flight;
  /** Links consol shipments on board (summaries). Always empty in live mode: see flight.links (counts only). */
  consol: ShipmentSummary[];
}

/** GET /api/track/flight?no=&date= */
export interface FlightByNumberResponse {
  /** Normalised compact flight number, e.g. "EK9341". */
  no: string;
  /** Date actually searched (falls back to the nearest operating day within ±3 days when no date was given). */
  date: string;
  flights: FlightRow[];
}

/* ───────────────────────── shipments / tracking ───────────────────────── */

export type ShipmentMode = 'consol' | 'direct';

export interface Party {
  name: string;
  city: string;
  country: string;
}

export type LegStatus = 'Planned' | 'Departed' | 'Arrived' | 'Cancelled';

export interface Leg {
  seq: number;
  /** False when only dates are known (ERP): show dates, not 00:00. */
  timeKnown: boolean;
  /** Provider of live times / status, for attribution. */
  statusBy?: string;
  flightNo: string;
  airline: AirlineRef;
  from: Airport;
  to: Airport;
  schedDep: string;
  schedArr: string;
  estDep?: string;
  estArr?: string;
  actualDep?: string;
  actualArr?: string;
  status: LegStatus;
  /** Present when the leg is a flight on the gateway board (link to /flights/[id]). */
  flightId?: string;
  kind?: FlightKind;
  aircraft?: string;
}

/**
 * IATA Cargo-IMP style milestone codes. CCD = cleared by customs.
 * Two Links codes used by live ERP data: BOE = customs declaration (Bill of Entry) filed, FDA = at final destination.
 */
export type MilestoneCode = 'BKD' | 'RCS' | 'MAN' | 'DEP' | 'ARR' | 'RCF' | 'NFD' | 'AWD' | 'CCD' | 'DLV' | 'BOE' | 'FDA';

export interface Milestone {
  code: MilestoneCode;
  label: string;
  /** IATA code of the place the event happens. */
  location: string;
  /** Actual time; present only when done. */
  at?: string;
  /** Planned / estimated time; present only when not done yet. */
  est?: string;
  done: boolean;
  /** Leg seq for DEP / ARR events. */
  leg?: number;
  /** False when only the date is known: show the date, not a time. */
  timeKnown: boolean;
}

export type ShipmentStatus =
  | 'Booked'
  | 'Received'
  | 'Manifested'
  | 'In transit'
  | 'Arrived'
  | 'At handler'
  | 'Notified'
  | 'In customs'
  | 'Customs cleared'
  | 'Delivered';

export const SHIPMENT_STATUSES: ShipmentStatus[] = ['Booked', 'Received', 'Manifested', 'In transit', 'Arrived', 'At handler', 'Notified', 'In customs', 'Customs cleared', 'Delivered'];

export interface Shipment {
  /** "PPP-SSSSSSSS"; the 8th serial digit is the mod-7 check digit of the first 7. */
  mawb: string;
  /** Links house bills ("LNK" + 7 digits). Empty for direct shipments, and always empty in live mode (see houses). */
  hawbs: string[];
  /** Number of house bills in the consol (counts only; equals hawbs.length in sample mode). */
  houses: number;
  mode: ShipmentMode;
  /** Carrier that issued the MAWB (from its prefix). */
  airline: AirlineRef;
  /** Sample mode only: live mode never exposes party names. */
  shipper?: Party;
  consignee?: Party;
  origin: Airport;
  /** Gateway (destination airport) of arrival. */
  destination: Airport & { iata: GatewayCode };
  /** Delivery city (sample mode only). */
  deliveryCity?: string;
  pieces: number;
  weightKg: number;
  chargeableKg?: number;
  volumeM3?: number;
  /** Goods description (sample mode only). */
  commodity?: string;
  legs: Leg[];
  milestones: Milestone[];
  status: ShipmentStatus;
  /** Estimated (or actual) arrival at the gateway. */
  eta: string;
  deliveredAt?: string;
  /** False when eta / deliveredAt are dates only. */
  timeKnown: boolean;
  updatedAt: string;
}

/** One house bill inside a consol (returned when tracking by HAWB). */
export interface House {
  hawb: string;
  /** Sample mode only. */
  shipper?: Party;
  consignee?: Party;
  pieces: number;
  weightKg: number;
  /** Sample mode only. */
  commodity?: string;
}

export interface ShipmentSummary {
  mawb: string;
  mode: ShipmentMode;
  origin: Airport;
  destination: GatewayCode;
  pieces: number;
  weightKg: number;
  houses: number;
  status: ShipmentStatus;
  commodity?: string;
  eta: string;
}

export type TrackErrorCode = 'invalid_format' | 'check_digit' | 'not_found';

/** GET /api/track?ref= (200) */
export interface TrackResponse {
  shipment: Shipment;
  query: { kind: 'mawb' | 'hawb'; ref: string };
  /** Present when the query was a HAWB. */
  house?: House;
}

/** Error body for 400 / 404 responses. */
export interface ApiError {
  error: string;
  code?: TrackErrorCode | 'bad_request' | 'not_found';
}

/* ───────────────────────── operators ───────────────────────── */

export type OperatorCategory =
  | 'Airline'
  | 'GSA/GSSA'
  | 'Handling agent'
  | 'Customs broker'
  | 'Freight forwarder'
  | 'Express courier'
  | 'Haulier'
  | 'Authority'
  | 'Links office';

export const OPERATOR_CATEGORIES: OperatorCategory[] = ['Airline', 'GSA/GSSA', 'Handling agent', 'Customs broker', 'Freight forwarder', 'Express courier', 'Haulier', 'Authority', 'Links office'];

export interface Operator {
  slug: string;
  name: string;
  category: OperatorCategory;
  gateways: GatewayCode[];
  /** Location / zone text, e.g. "Cargo City, Building 2". */
  location: string;
  /** Airlines only. */
  iata?: string;
  /** Airlines only: 3-digit AWB prefix. */
  prefix?: string;
  phone?: string;
  email?: string;
  website?: string;
  description: string;
  services?: string[];
  /** True for invented sample entries (every non-airline in sample mode). */
  fictional: boolean;
  /** Live mode, airlines: Links air-import shipments carried in the last 365 days. */
  shipments?: number;
}

export type OperatorRow = Pick<Operator, 'slug' | 'name' | 'category' | 'gateways' | 'location' | 'iata' | 'prefix' | 'fictional' | 'shipments'>;

export interface OperatorQuery {
  q?: string;
  category?: OperatorCategory;
  gateway?: GatewayCode;
  page?: number;
  pageSize?: number;
}

/** GET /api/operators */
export interface OperatorListResponse {
  rows: OperatorRow[];
  total: number;
  page: number;
  pageSize: number;
  /** Counts honour q + gateway but not the category filter. */
  categories: { name: OperatorCategory; count: number }[];
}

/** GET /api/operators/[slug] */
export interface OperatorDetailResponse {
  operator: Operator;
}

/* ───────────────────────── consol services ───────────────────────── */

export interface ConsolDeparture {
  /** Departure date from origin (origin local calendar). */
  date: string;
  /** Booking / cargo cut-off, ISO with the ORIGIN airport's offset. */
  cutoffAt: string;
  /** Expected arrival date at the gateway. */
  arrives: string;
}

export interface ConsolService {
  id: string;
  origin: Airport;
  destinations: GatewayCode[];
  carrier: AirlineRef;
  /** Transit hub, if not a direct flight. */
  via?: Airport;
  /** Human routing, e.g. "FRA → DXB → BOM / DEL". */
  routing: string;
  /** ISO weekdays of departure from origin. */
  weekdays: number[];
  /** e.g. "Mon · Wed · Fri". */
  weekdayLabel: string;
  cutoff: { daysBefore: number; time: string; label: string };
  /** Airport-to-airport transit time in days. */
  transitDays: number;
  /** Next three departures after today. */
  nextDepartures: ConsolDeparture[];
  notes: string;
}

/**
 * Live mode: a real origin → gateway lane, from Links air-import jobs in the last `windowDays` days.
 * Counts only; no waybill numbers.
 */
export interface ConsolLane {
  /** URL-safe id, e.g. "mla-amd". */
  id: string;
  origin: Airport;
  gateway: GatewayCode;
  gatewayCity: string;
  /** Airlines that carried the lane's jobs (from the MAWB prefix), most used first. */
  airlines: (AirlineRef & { shipments: number })[];
  /** Import jobs (shipments) in the window. */
  jobs: number;
  /** Distinct master air waybills in the window. */
  mawbs: number;
  /** MAWBs that are consols (more than one job, or carrying house bills). */
  consols: number;
  weightKg: number;
  /** Distinct flights (flight number + date) in the window. */
  flights: number;
  /** ISO weekdays (1 = Monday) on which flights were seen. */
  weekdays: number[];
  /** e.g. "Mon · Thu". */
  weekdayLabel: string;
  /** Most recent flight date on or before today. */
  lastFlight: string | null;
  /** Next flight date after today already known to Links, if any. */
  nextFlight: string | null;
}

/** GET /api/consol?origin= */
export interface ConsolListResponse {
  /** Weekly services (sample mode). Empty in live mode. */
  services: ConsolService[];
  /** Real lanes (live mode only). */
  lanes?: ConsolLane[];
  /** Live mode: look-back window of the lanes in days. */
  windowDays?: number;
  /** Every origin with its service (or lane) count (not affected by the origin filter). */
  origins: (Airport & { count: number })[];
  updatedAt: string;
}

/* ───────────────────────── stats ───────────────────────── */

/** GET /api/stats */
export interface Stats {
  date: string;
  updatedAt: string;
  /** Monday and Sunday of the current week (site time zone). */
  weekStart: string;
  weekEnd: string;
  /** Inbound cargo flights scheduled today, all gateways, excluding cancellations. */
  inboundToday: number;
  freightersToday: number;
  bellyToday: number;
  /** Inbound flights already landed / arrived today. */
  landedToday: number;
  /** Inbound flights this week carrying at least one Links consol MAWB. */
  consolFlightsWeek: number;
  consolMawbsWeek: number;
  /** Planned inbound cargo tonnes this week, all gateways. */
  tonnesWeek: number;
  /** Links consol chargeable tonnes this week. */
  consolTonnesWeek: number;
  /** % of inbound flights landed in the last 24 h within 15 min of schedule. Null if none landed or unknown (live mode: always null; hide the tile). */
  onTimePct: number | null;
  capabilities: SourceCapabilities;
  byGateway: { gateway: GatewayCode; inboundToday: number; freightersToday: number; consolToday: number }[];
}
