/** Sample DataSource: deterministic generated data (seeded by the site-zone calendar date). */
import type { DataSource } from '../types';
import type { OperatorQuery } from '../../types';
import { OPERATOR_CATEGORIES } from '../../types';
import { parseFlightNo, parseTrackRef } from '../../refs';
import { toZonedIso } from '../../time';
import { flightsByNumber, gatewayList, baseById, computeStats, queryFlights, SAMPLE_CAPABILITIES, toFlight, toRow } from './flights';
import { boardConsolShipment, shipmentFor, shipmentForHawb, summarize } from './shipments';
import { OPERATORS } from './operators';
import { SERVICES, toConsolService } from './consol';
import { pubAirport } from './ref';

const PAGE = 20;

export const sampleSource: DataSource = {
  mode: 'sample',
  capabilities: SAMPLE_CAPABILITIES,

  async listFlights(q) {
    return queryFlights(q, Date.now());
  },

  async getFlight(id) {
    const b = baseById(id);
    if (!b) return null;
    const now = Date.now();
    return { flight: toFlight(b, now), consol: b.consol.map(c => summarize(boardConsolShipment(b, c, now))) };
  },

  async findFlightsByNumber(no, date) {
    const p = parseFlightNo(no);
    if (!p.ok) return null;
    const r = flightsByNumber(p.compact, date, Date.now());
    return { no: p.compact, date: r.date, flights: r.flights.map(toRow) };
  },

  async track(ref) {
    const p = parseTrackRef(ref);
    if (p.kind === 'invalid') return { ok: false, status: 400, code: p.code, error: p.error };
    const now = Date.now();
    if (p.kind === 'hawb') {
      const hit = shipmentForHawb(p.ref, now);
      if (!hit) return { ok: false, status: 404, code: 'not_found', error: `No Links house bill ${p.ref} was found.` };
      return { ok: true, shipment: hit.shipment, house: hit.house, query: { kind: 'hawb', ref: p.ref } };
    }
    return { ok: true, shipment: shipmentFor(p.ref, now), query: { kind: 'mawb', ref: p.ref } };
  },

  async listOperators(q: OperatorQuery) {
    const pageSize = q.pageSize ?? PAGE;
    const text = q.q?.trim().toLowerCase();
    const base = OPERATORS.filter(o =>
      (!q.gateway || o.gateways.includes(q.gateway)) &&
      (!text || [o.name, o.category, o.location, o.description, o.iata, o.prefix, ...o.gateways, ...(o.services ?? [])].filter(Boolean).join(' ').toLowerCase().includes(text)),
    );
    const counts = new Map<string, number>();
    for (const o of base) counts.set(o.category, (counts.get(o.category) ?? 0) + 1);
    const filtered = q.category ? base.filter(o => o.category === q.category) : base;
    const pages = Math.max(1, Math.ceil(filtered.length / pageSize));
    const page = Math.min(Math.max(1, q.page ?? 1), pages);
    return {
      rows: filtered.slice((page - 1) * pageSize, page * pageSize).map(o => ({ slug: o.slug, name: o.name, category: o.category, gateways: o.gateways, location: o.location, iata: o.iata, prefix: o.prefix, fictional: o.fictional })),
      total: filtered.length,
      page,
      pageSize,
      categories: OPERATOR_CATEGORIES.filter(c => counts.has(c)).map(c => ({ name: c, count: counts.get(c)! })),
    };
  },

  async getOperator(slug) {
    return OPERATORS.find(o => o.slug === slug) ?? null;
  },

  async listConsol(origin) {
    const now = Date.now();
    const o = origin?.toUpperCase();
    const counts = new Map<string, number>();
    for (const s of SERVICES) counts.set(s.origin, (counts.get(s.origin) ?? 0) + 1);
    return {
      services: SERVICES.filter(s => !o || s.origin === o).map(s => toConsolService(s, now)),
      origins: [...counts].map(([iata, count]) => ({ ...pubAirport(iata), count })),
      updatedAt: toZonedIso(now),
    };
  },

  async getStats() {
    return computeStats(Date.now());
  },

  async listGateways() {
    return gatewayList(Date.now());
  },
};
