'use client';
/**
 * Source capabilities for client components (what the active data source can show).
 * The root layout provides the server's `capabilities`; components hide what the source cannot provide.
 */
import { createContext, useContext } from 'react';
import type { SourceCapabilities } from '@/lib/types';

const SAMPLE: SourceCapabilities = {
  mode: 'sample', departures: true, liveStatus: true, flightKinds: true,
  directory: 'full', consol: 'services', listRefs: true, hawbFormat: 'links',
};

const Ctx = createContext<SourceCapabilities>(SAMPLE);

export function SiteConfigProvider({ value, children }: { value: SourceCapabilities; children: React.ReactNode }) {
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useCapabilities = () => useContext(Ctx);
