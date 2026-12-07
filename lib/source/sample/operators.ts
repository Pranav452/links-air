/**
 * Sample operators directory. Airlines are real (name + codes only, no contact details).
 * Every other entry is FICTIONAL, with contact details on example.com / +91 000 … so it reads as sample.
 */
import type { GatewayCode, Operator, OperatorCategory } from '../../types';
import { Rng } from '../../rng';
import { AIRLINES, handlersOf, ROUTES } from './ref';

const slugify = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
/** Every gateway of the sample schedule, in first-appearance order. */
const ALL_GW: GatewayCode[] = [...new Set(ROUTES.map(r => r[1]))];
const ZONE: Record<GatewayCode, string[]> = {
  BOM: ['Cargo complex, Building 1', 'Cargo complex, Building 3', 'Air cargo logistics park', 'Cargo terminal, north side'],
  DEL: ['Cargo terminal, Building A', 'Cargo terminal, Building C', 'Aerocity logistics area', 'Cargo village'],
  MAA: ['Cargo terminal, Meenambakkam', 'Air cargo complex', 'Airport logistics park'],
  BLR: ['Cargo terminal, Devanahalli', 'Air cargo village', 'Airport logistics park'],
  HYD: ['Cargo terminal, Shamshabad', 'Air cargo complex', 'Pharma zone'],
  AMD: ['Cargo terminal', 'Air cargo complex'],
  DXB: ['Cargo village', 'Dubai Logistics City', 'Freight gate area'],
  CMB: ['Cargo terminal, Katunayake', 'Airport logistics park'],
};
const zoneOf = (gw: GatewayCode) => ZONE[gw] ?? ['Airport cargo area'];

function contact(r: Rng, slug: string) {
  return {
    phone: `+91 000 ${r.int(100, 999)} ${r.int(1000, 9999)}`,
    email: `${slug.split('-').slice(0, 2).join('.')}@example.com`,
    website: `https://example.com/${slug}`,
  };
}

interface Seed { name: string; category: OperatorCategory; gateways: GatewayCode[]; description: string; services: string[] }

const FICTIONAL: Seed[] = [
  // GSA / GSSA
  { name: 'Skybridge Cargo Sales', category: 'GSA/GSSA', gateways: ['BOM', 'DEL'], description: 'General sales agent selling main-deck and belly capacity for carriers without a local cargo office.', services: ['Capacity sales', 'Rate quotes', 'Booking control'] },
  { name: 'Aeroline GSSA', category: 'GSA/GSSA', gateways: ['BOM', 'DEL', 'BLR'], description: 'Full-service cargo GSSA covering sales, reservations and documentation for Gulf and Asian carriers.', services: ['Capacity sales', 'Reservations', 'Documentation'] },
  { name: 'Peninsula Air Cargo Representation', category: 'GSA/GSSA', gateways: ['MAA', 'BLR'], description: 'Represents long-haul carriers in south India.', services: ['Capacity sales', 'Claims handling'] },
  { name: 'Gulfstream Cargo Partners', category: 'GSA/GSSA', gateways: ['DXB', 'BOM'], description: 'Charter brokerage and GSA services for freighter operators between the Gulf and India.', services: ['Charters', 'Capacity sales'] },
  { name: 'Western Corridor Cargo Sales', category: 'GSA/GSSA', gateways: ['AMD', 'BOM'], description: 'Cargo sales office for belly operators serving Gujarat and Maharashtra.', services: ['Capacity sales', 'Booking control'] },
  { name: 'Island Air Cargo Agency', category: 'GSA/GSSA', gateways: ['CMB'], description: 'GSA for Sri Lanka with a focus on apparel and tea exporters.', services: ['Capacity sales', 'Rate quotes'] },
  // Customs brokers
  { name: 'Prism Customs House Agents', category: 'Customs broker', gateways: ['BOM'], description: 'Import declarations, duty and GST calculations and customs advice for Mumbai importers.', services: ['Import clearance', 'Tariff classification', 'Duty deferment'] },
  { name: 'Mehta & Rao Customs', category: 'Customs broker', gateways: ['BOM', 'AMD'], description: 'Customs brokerage inside the cargo complex with same-day clearance for air imports.', services: ['Import clearance', 'Transit documents', 'Inspections'] },
  { name: 'Metro Customs Services', category: 'Customs broker', gateways: ['DEL'], description: 'Electronic declarations and certificate checks for pharma and electronics imports.', services: ['Import clearance', 'Health certificates'] },
  { name: 'Coastal Customs Partners', category: 'Customs broker', gateways: ['MAA'], description: 'Clearance desk for auto components and machinery at Chennai.', services: ['Import clearance', 'Bonded storage coordination'] },
  { name: 'Silicon Valley Customs Agency', category: 'Customs broker', gateways: ['BLR'], description: 'Courier and low-value consignment clearance for Bengaluru technology importers.', services: ['Express clearance', 'Low-value imports'] },
  { name: 'Nizam Customs Brokers', category: 'Customs broker', gateways: ['HYD'], description: 'Customs brokerage for pharmaceutical and biotech importers.', services: ['Import clearance', 'Cold-chain coordination'] },
  { name: 'Jebel Customs Clearing', category: 'Customs broker', gateways: ['DXB'], description: 'Clearance and customs warehousing for re-export cargo in Dubai.', services: ['Import clearance', 'Customs warehouse'] },
  { name: 'Pan-India Customs Consulting', category: 'Customs broker', gateways: ALL_GW, description: 'Customs compliance consulting and audits across Indian airports.', services: ['Compliance audits', 'Advance rulings'] },
  // Freight forwarders
  { name: 'Horizon Freight', category: 'Freight forwarder', gateways: ['BOM', 'DEL'], description: 'Air import and export forwarding for electronics and lifestyle brands.', services: ['Air import', 'Air export', 'Hanging garments'] },
  { name: 'Southern Cross Logistics', category: 'Freight forwarder', gateways: ['MAA', 'BLR'], description: 'Forwarder specialised in machinery spare parts and AOG shipments.', services: ['Air import', 'Time-critical'] },
  { name: 'Gulf Gateway Logistics', category: 'Freight forwarder', gateways: ['DXB', 'BOM'], description: 'Multimodal forwarder with sea-air solutions via the Gulf.', services: ['Sea-air', 'Air import'] },
  { name: 'Deccan Air Freight', category: 'Freight forwarder', gateways: ['HYD'], description: 'Air freight for pharma and IT hardware suppliers around Hyderabad.', services: ['Air import', 'Air export'] },
  { name: 'Narmada Forwarding', category: 'Freight forwarder', gateways: ['AMD'], description: 'Forwarding and project cargo for Gujarat industry.', services: ['Project cargo', 'Air import'] },
  { name: 'Ganges Cargo', category: 'Freight forwarder', gateways: ['DEL'], description: 'Small forwarder for northern India manufacturers.', services: ['Air import', 'Road feeder'] },
  { name: 'Lanka Express Forwarding', category: 'Freight forwarder', gateways: ['CMB'], description: 'Air and sea forwarding for Sri Lankan importers.', services: ['Air import', 'Sea freight'] },
  { name: 'Unity Logistics Aerea', category: 'Freight forwarder', gateways: ['BOM', 'DEL', 'MAA'], description: 'Neutral consolidator offering co-loading for smaller forwarders.', services: ['Co-loading', 'Consolidation'] },
  // Express couriers
  { name: 'Bolt Express', category: 'Express courier', gateways: ['BOM', 'DEL'], description: 'Next-day documents and parcels between the world and metro India.', services: ['Documents', 'Parcels', 'Customs-cleared delivery'] },
  { name: 'Arrow Courier', category: 'Express courier', gateways: ['BLR', 'HYD'], description: 'Overnight express network across the south.', services: ['Overnight express', 'E-commerce'] },
  { name: 'Swift Metro Express', category: 'Express courier', gateways: ['DEL'], description: 'Same-day courier for Delhi NCR.', services: ['Same-day', 'On-board courier'] },
  { name: 'Hawk Air Courier', category: 'Express courier', gateways: ['BOM', 'DXB'], description: 'Hand-carry and on-board courier service for urgent parts.', services: ['On-board courier', 'Hand-carry'] },
  // Hauliers
  { name: 'Western Ghats Transport', category: 'Haulier', gateways: ['BOM', 'AMD'], description: 'Groupage and full-truck delivery from airport handlers across western India.', services: ['Groupage', 'FTL', 'Tail-lift'] },
  { name: 'Grand Trunk Roadways', category: 'Haulier', gateways: ['DEL', 'AMD'], description: 'Daily trunking between Delhi, Jaipur and Ahmedabad.', services: ['Trunking', 'Groupage'] },
  { name: 'Coromandel Haulage', category: 'Haulier', gateways: ['MAA'], description: 'Last-mile delivery for Tamil Nadu industrial districts.', services: ['Last mile', 'Tail-lift'] },
  { name: 'Deccan Road Freight', category: 'Haulier', gateways: ['BLR', 'HYD'], description: 'Road feeder service between Bengaluru, Hyderabad and Chennai.', services: ['Road feeder service', 'Bonded transport'] },
  { name: 'Cool Chain Trucking', category: 'Haulier', gateways: ['HYD', 'BOM'], description: 'Temperature-controlled trucking from airport to pharma plants.', services: ['Reefer', 'Groupage'] },
  { name: 'Creek Road Transport', category: 'Haulier', gateways: ['DXB'], description: 'Bonded and domestic delivery around Dubai and the northern emirates.', services: ['Bonded transport', 'Last mile'] },
  { name: 'Express Carriers Lanka', category: 'Haulier', gateways: ['CMB'], description: 'Same-day collections from Colombo airport handlers.', services: ['Same-day', 'Groupage'] },
  // Authorities (fictional sample entries)
  { name: 'Customs cargo desk, Mumbai (sample)', category: 'Authority', gateways: ['BOM'], description: 'Sample listing standing in for the customs office that supervises import clearance and inspections.', services: ['Inspections', 'Release of goods'] },
  { name: 'Customs cargo desk, Delhi (sample)', category: 'Authority', gateways: ['DEL'], description: 'Sample listing standing in for the Delhi cargo customs office.', services: ['Inspections', 'Release of goods'] },
  { name: 'Animal and plant quarantine point (sample)', category: 'Authority', gateways: ['BOM', 'DEL', 'MAA'], description: 'Sample listing for veterinary and food checks on regulated imports.', services: ['Veterinary checks', 'Food safety'] },
  { name: 'Plant quarantine service, southern airports (sample)', category: 'Authority', gateways: ['MAA', 'BLR', 'HYD'], description: 'Sample listing for phytosanitary inspections of plants and wood packaging.', services: ['Phytosanitary checks'] },
  // Links offices (placeholders until confirmed)
  { name: 'Links import desk, Mumbai', category: 'Links office', gateways: ['BOM', 'AMD'], description: 'Links deconsolidation and import coordination for consols landing at Mumbai and Ahmedabad. Address and contacts to be confirmed.', services: ['Deconsolidation', 'Customs coordination', 'Delivery booking'] },
  { name: 'Links import desk, Delhi', category: 'Links office', gateways: ['DEL'], description: 'Links import coordination for northern India. Address and contacts to be confirmed.', services: ['Deconsolidation', 'Customs coordination'] },
  { name: 'Links import desk, South', category: 'Links office', gateways: ['MAA', 'BLR', 'HYD'], description: 'Links coordination for consols into Chennai, Bengaluru and Hyderabad. Address and contacts to be confirmed.', services: ['Customs coordination', 'Delivery booking'] },
  { name: 'Links customer service', category: 'Links office', gateways: ALL_GW, description: 'Single contact point for quotes, bookings and tracking questions. Contacts to be confirmed.', services: ['Quotes', 'Bookings', 'Tracking support'] },
];

function build(): Operator[] {
  const out: Operator[] = [];
  // Airlines: gateways from the sample schedule; no contact details.
  const gwByAirline = new Map<string, Set<GatewayCode>>();
  for (const [al, gw] of ROUTES) (gwByAirline.get(al) ?? gwByAirline.set(al, new Set()).get(al)!).add(gw);
  for (const [code, gws] of gwByAirline) {
    const a = AIRLINES[code];
    const gateways = ALL_GW.filter(g => gws.has(g));
    out.push({
      slug: slugify(`${a.name}-${a.code}`),
      name: a.name,
      category: 'Airline',
      gateways,
      location: `Cargo handled at ${gateways.join(', ')}`,
      iata: a.code,
      prefix: a.prefix,
      description: `${a.name} (IATA ${a.code}, AWB prefix ${a.prefix}). Appears on the sample board with flights into ${gateways.join(', ')}. Schedules shown on this site are illustrative.`,
      fictional: false,
    });
  }
  // Handlers (the ones used on the board)
  for (const gw of ALL_GW) {
    for (const name of handlersOf(gw)) {
      const slug = slugify(name), r = new Rng(`op|${slug}`);
      out.push({
        slug, name, category: 'Handling agent', gateways: [gw], location: r.pick(zoneOf(gw)), ...contact(r, slug),
        description: `Ground handling agent at ${gw}: freighter and belly ramp handling, import warehouse, ULD break-down and customs-bonded storage.`,
        services: ['Ramp handling', 'Import warehouse', 'ULD break-down', 'Bonded storage'],
        fictional: true,
      });
    }
  }
  for (const s of FICTIONAL) {
    const slug = slugify(s.name), r = new Rng(`op|${slug}`);
    const isLinks = s.category === 'Links office';
    out.push({
      slug, name: s.name, category: s.category, gateways: s.gateways,
      location: isLinks ? 'Address to be confirmed' : r.pick(zoneOf(s.gateways[0])),
      ...(isLinks ? { email: 'air-import@example.com', phone: '+00 000 000 0000' } : contact(r, slug)),
      description: s.description, services: s.services, fictional: true,
    });
  }
  return out.sort((a, b) => a.name.localeCompare(b.name));
}

export const OPERATORS: Operator[] = build();
