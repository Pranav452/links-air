import type {
  ConsolListResponse, Flight, FlightByNumberResponse, FlightDetailResponse, FlightListResponse, FlightQuery,
  GatewayInfo, Operator, OperatorListResponse, OperatorQuery, SourceCapabilities, Stats, TrackResponse, TrackErrorCode,
} from '../types';

export type DataMode = 'sample' | 'live';

export type TrackResult =
  | ({ ok: true } & TrackResponse)
  | { ok: false; status: 400 | 404; code: TrackErrorCode; error: string };

/**
 * The only data boundary of the app. Route handlers and server components call this;
 * nothing else touches the generator or (later) a live feed.
 * All methods are async so a live implementation can do I/O.
 */
export interface DataSource {
  readonly mode: DataMode;
  /** What this source can show (departures, live status, directory kind, …). Pages and APIs pass it to the UI. */
  readonly capabilities: SourceCapabilities;
  listFlights(q: FlightQuery): Promise<FlightListResponse>;
  /** null when the id does not exist. */
  getFlight(id: string): Promise<FlightDetailResponse | null>;
  /** `no` in any form ("EK 205", "ek0205"). null when the number does not parse. */
  findFlightsByNumber(no: string, date?: string): Promise<FlightByNumberResponse | null>;
  /** MAWB (with or without dash) or HAWB. Sample: "LNK"+7 digits; live: any house bill number (normalised). */
  track(ref: string): Promise<TrackResult>;
  listOperators(q: OperatorQuery): Promise<OperatorListResponse>;
  getOperator(slug: string): Promise<Operator | null>;
  /** origin = IATA code filter (optional). */
  listConsol(origin?: string): Promise<ConsolListResponse>;
  getStats(): Promise<Stats>;
  /**
   * Links destination airports (gateways), busiest first: sorted by inboundToday descending, then by
   * code. This is the ONLY source of the gateway set; nothing in the app hard-codes one. An empty
   * array is valid (the UI then hides gateway chips and filters).
   */
  listGateways(): Promise<GatewayInfo[]>;
}

export type { Flight };
