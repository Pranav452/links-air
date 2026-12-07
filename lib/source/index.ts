/**
 * Data access entry point — the ONLY module pages and route handlers should import data from.
 *
 *   import { source, isSample, parseFlightQuery } from '@/lib/source';
 *   const data = await source.listFlights(parseFlightQuery(searchParams));
 *
 * DATA_MODE env selects the implementation:
 *   'sample' (default) — deterministic generated data, no external dependencies.
 *   'live'             — real Links air imports read (SELECT only) from the MP Cargo ERP database, see
 *                        lib/source/live. Optional flight-status overlay: lib/flightstatus.
 * `capabilities` says what the active source can show; the UI hides what it cannot (e.g. departures in live mode).
 * Server-only: do not import from client components.
 */
import type { SourceCapabilities } from '../types';
import type { DataMode, DataSource } from './types';
import { sampleSource } from './sample';
import { liveSource } from './live';

const requested = (process.env.DATA_MODE ?? 'sample').trim().toLowerCase();

function pick(): DataSource {
  if (requested === 'live') return liveSource;
  if (requested !== 'sample') console.warn(`[links] Unknown DATA_MODE "${requested}", serving sample data.`);
  return sampleSource;
}

export const source: DataSource = pick();
export const DATA_MODE: DataMode = source.mode;
/** True when the site shows generated sample data (the header shows a "Sample data" pill). */
export const isSample = source.mode === 'sample';
/** What the active source can show. */
export const capabilities: SourceCapabilities = source.capabilities;

export type { DataSource, DataMode, TrackResult } from './types';
export { SnapshotUnavailableError, isUnavailable } from './errors';
export { parseFlightQuery, parseOperatorQuery, toSearchParams } from './query';
