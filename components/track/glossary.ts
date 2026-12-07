import type { IconName } from '@/components/icons';
import type { MilestoneCode } from '@/lib/types';

export const GLOSSARY: { code: MilestoneCode; name: string; body: string; icon: IconName }[] = [
  { code: 'BKD', name: 'Booked', body: 'Space is booked on the flight and the house bill is created.', icon: 'calendar' },
  { code: 'RCS', name: 'Received from shipper', body: 'The cargo has been handed over at the origin warehouse.', icon: 'pickup' },
  { code: 'MAN', name: 'Manifested', body: 'The shipment is on the flight manifest and loaded for departure.', icon: 'layers' },
  { code: 'DEP', name: 'Departed', body: 'The aircraft has left the origin or a transit hub.', icon: 'departure' },
  { code: 'ARR', name: 'Arrived', body: 'The aircraft has landed at the hub or at the destination gateway.', icon: 'arrival' },
  { code: 'RCF', name: 'Received from flight', body: 'The ground handler has broken down the ULDs and received the cargo.', icon: 'warehouse' },
  { code: 'NFD', name: 'Notified for delivery', body: 'The consignee or broker has been told the cargo is ready.', icon: 'mail' },
  { code: 'AWD', name: 'Documents delivered', body: 'Shipping documents have been passed to the customs broker.', icon: 'box' },
  { code: 'CCD', name: 'Customs cleared', body: 'The import declaration is accepted and the goods are released.', icon: 'shield' },
  { code: 'DLV', name: 'Delivered', body: 'The cargo reached the consignee, with proof of delivery.', icon: 'truck' },
];

/** Milestones recorded in Links' own shipment records (live mode). */
export const LIVE_GLOSSARY: typeof GLOSSARY = [
  { code: 'BKD', name: 'Job opened', body: 'Links has opened the import job for the shipment.', icon: 'calendar' },
  { code: 'AWD', name: 'Documents received', body: 'Links has received the shipping documents.', icon: 'box' },
  { code: 'DEP', name: 'Flight', body: 'The flight carrying the shipment towards the destination gateway.', icon: 'departure' },
  { code: 'ARR', name: 'Arrived', body: 'The flight has landed at the destination gateway (or is due to, per schedule).', icon: 'arrival' },
  { code: 'BOE', name: 'Customs declaration filed', body: 'The import declaration has been filed with customs.', icon: 'shield' },
  { code: 'FDA', name: 'At final destination', body: 'The shipment has reached its final destination.', icon: 'pin' },
  { code: 'DLV', name: 'Delivered', body: 'The cargo has been delivered.', icon: 'truck' },
];

export const MILESTONE_ICON: Record<MilestoneCode, IconName> = {
  ...(Object.fromEntries(GLOSSARY.map(g => [g.code, g.icon])) as Record<MilestoneCode, IconName>),
  BOE: 'shield',
  FDA: 'pin',
};
