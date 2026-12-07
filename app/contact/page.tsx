import type { Metadata } from 'next';
import type { Operator } from '@/lib/types';
import { source } from '@/lib/source';
import { SITE } from '@/lib/site';
import { airportCity } from '@/lib/gateways';
import { Badge, Card, Container, PageHero, SectionHeading } from '@/components/ui';
import { Icon, type IconName } from '@/components/icons';
import { ContactForm } from '@/components/contact/ContactForm';

export const metadata: Metadata = { title: 'Contact', description: 'Contact the Links air import desk bookings, shipment status, customs and delivery.' };

const FAQ: { q: string; a: string }[] = [
  { q: 'What are the consol cut-offs?', a: 'Each weekly consol service has a fixed departure day and a cargo cut-off at origin, usually one or two days before departure. The Consol page lists the cut-off and the next three departures for every service. Cargo that misses the cut-off moves to the next departure.' },
  { q: 'How do I track my shipment?', a: 'Enter the master air waybill (11 digits, e.g. 176-12345675), the Links house bill (LNK followed by 7 digits) or a flight number on the Track page. You see the flights, the milestones from booking to delivery and the estimated arrival at the destination airport.' },
  { q: 'Who handles customs clearance?', a: 'Clearance is filed by a customs broker at the gateway, either one nominated by the consignee or one arranged through Links. Duties and import taxes are payable by the importer. The Operators directory lists the brokers by gateway.' },
  { q: 'How is the cargo delivered after landing?', a: 'After landing the cargo is received by the ground handler, deconsolidated, and released once customs clearance is done. Links books the haulier, agrees an appointment with the consignee where required, and delivers to the door.' },
  { q: 'Which documents do I need?', a: 'Normally the commercial invoice, the packing list and the house air waybill, plus any licence or certificate for regulated goods such as food, pharma or batteries. Send them to the import desk before the flight lands so clearance can start on arrival.' },
  { q: 'Which airports can you deliver through?', a: 'Links consols land at the destination airports listed in the header and on the flight board, depending on the service. The Consol page shows which gateways each service lands at.' },
];

export default async function ContactPage() {
  const list = await source.listOperators({ category: 'Links office', pageSize: 20 });
  const offices = (await Promise.all(list.rows.map(r => source.getOperator(r.slug)))).filter((o): o is Operator => !!o);
  const c = SITE.company;
  const channels: { icon: IconName; label: string; value: string; href?: string }[] = [
    { icon: 'mail', label: 'Import desk email', value: c.email, href: `mailto:${c.email}` },
    { icon: 'phone', label: 'Phone', value: c.phone, href: `tel:${c.phone.replace(/[^\d+]/g, '')}` },
    { icon: 'pin', label: 'Office', value: c.address.join(', ') },
    { icon: 'clock', label: 'Opening hours', value: c.hours },
  ];

  return (
    <>
      <PageHero
        eyebrow="Contact"
        title="Talk to the import desk"
        intro="Bookings, shipment status, customs and delivery: tell us what you need and quote the air waybill if you have one."
        crumbs={[{ label: 'Home', href: '/' }, { label: 'Contact' }]}
      />

      <Container className="grid gap-6 py-10 sm:py-12 lg:grid-cols-[1.35fr_1fr]">
        <Card title="Send a request" className="order-2 lg:order-1">
          <ContactForm to={c.email} placeholder={c.placeholder} />
        </Card>
        <div className="order-1 flex flex-col gap-6 lg:order-2">
          <Card title="Contact channels">
            <ul className="flex flex-col gap-4">
              {channels.map(ch => (
                <li key={ch.label} className="flex items-start gap-3">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-mist text-navy"><Icon name={ch.icon} size={17} /></span>
                  <div className="min-w-0">
                    <div className="lbl">{ch.label}</div>
                    {ch.href ? <a href={ch.href} className="break-all text-[15px] font-semibold text-navy hover:text-red">{ch.value}</a> : <div className="text-[15px] font-semibold text-ink">{ch.value}</div>}
                  </div>
                </li>
              ))}
            </ul>
            {c.placeholder && <p className="mt-5 border-t border-line pt-3 text-[12.5px] text-mute">These details are placeholders until Links confirms the real ones.</p>}
          </Card>
        </div>
      </Container>

      {offices.length > 0 && (
        <section className="bg-white py-12 sm:py-16">
          <Container>
            <SectionHeading eyebrow="Links offices" title="Where we work" intro="Import desks by gateway." />
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {offices.map(o => (
                <li key={o.slug} className="min-w-0">
                  <Card href={`/operators/${o.slug}`} className="h-full">
                    <h3 className="text-[15.5px] font-bold leading-snug text-ink">{o.name}</h3>
                    <div className="mt-2 flex flex-wrap gap-1">{o.gateways.map(g => <Badge key={g} tone="mist" title={airportCity(g)}>{g}</Badge>)}</div>
                    <p className="mt-3 flex items-start gap-1.5 text-[13px] text-mute"><Icon name="pin" size={14} className="mt-0.5 shrink-0" />{o.location}</p>
                    {o.phone && <p className="num mt-1.5 flex items-center gap-1.5 text-[14px] text-ink"><Icon name="phone" size={14} className="text-mute" />{o.phone}</p>}
                    {o.email && <p className="mt-1 flex items-center gap-1.5 break-all text-[13px] text-ink"><Icon name="mail" size={14} className="shrink-0 text-mute" />{o.email}</p>}
                  </Card>
                </li>
              ))}
            </ul>
          </Container>
        </section>
      )}

      <section className="py-12 sm:py-16">
        <Container>
          <SectionHeading eyebrow="FAQ" title="Before you write" intro="Short answers to the questions we hear most." />
          <div className="max-w-3xl divide-y divide-line overflow-hidden rounded-2xl border border-line bg-white">
            {FAQ.map(f => (
              <details key={f.q} className="group">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-5 py-4 text-[15.5px] font-semibold text-ink hover:bg-ice [&::-webkit-details-marker]:hidden">
                  {f.q}
                  <Icon name="chevronDown" size={18} className="shrink-0 text-mute transition group-open:rotate-180" />
                </summary>
                <p className="px-5 pb-5 text-[14.5px] leading-relaxed text-mute">{f.a}</p>
              </details>
            ))}
          </div>
        </Container>
      </section>
    </>
  );
}
