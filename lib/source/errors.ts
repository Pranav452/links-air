/** Thrown by the live source when no snapshot of the ERP data could be loaded yet (DB unreachable). */
export class SnapshotUnavailableError extends Error {
  readonly code = 'unavailable';
  constructor() {
    super('Live data is temporarily unavailable.');
    this.name = 'SnapshotUnavailableError';
  }
}

export const isUnavailable = (e: unknown): boolean =>
  e instanceof SnapshotUnavailableError || (e as { name?: string } | null)?.name === 'SnapshotUnavailableError';
