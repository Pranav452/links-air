import type { Metadata } from 'next';
import Link from 'next/link';
import { connection } from 'next/server';
import { capabilities, source } from '@/lib/source';
import { ArrowLink, Card, Container, PageHero, Section } from '@/components/ui';
import { TrackBox } from '@/components/TrackBox';
import { Icon } from '@/components/icons';
import { RecentList } from '@/components/track/Recent';
import { GLOSSARY, LIVE_GLOSSARY } from '@/components/track/glossary';

export const metadata: Metadata = { title: 'Track a shipment', description: 'Track a Links air import by air waybill, house bill or flight number.' };

interface Sample { ref: string; kind: 'mawb' | 'hawb' | 'flight'; note: string }

/** Samples taken from today's board so every link works. */
async function loadSamples(): Promise<Sample[]> {
  const out: Sample[] = [];
  if (!capabilities.listRefs) {
    // Live: waybill and house bill numbers are private tracking keys; only flight numbers are offered as examples.
    try {
      const list = await source.listFlights({ dir: 'arr', pageSize: 12 });
      const seen = new Set<string>();
      for (const f of list.rows) {
        const no = f.flightNo.replace(/\s+/g, '');
        if (seen.has(no) || out.length >= 3) continue;
        seen.add(no);
        out.push({ ref: no, kind: 'flight', note: `${f.airline.name} from ${f.otherEnd.city}` });
      }
    } catch { /* no examples */ }
    return out;
  }
  try {
    const list = await source.listFlights({ dir: 'arr', consol: true, pageSize: 6 });
    const details = await Promise.all(list.rows.slice(0, 3).map(f => source.getFlight(f.id)));
    for (const d of details) {
      const c = d?.consol[0];
      if (d && c && out.length < 2) out.push({ ref: c.mawb, kind: 'mawb', note: `Consol from ${c.origin.city} on ${d.flight.flightNo}` });
    }
    if (out[0]) {
      const t = await source.track(out[0].ref);
      if (t.ok && t.shipment.hawbs[0]) out.push({ ref: t.shipment.hawbs[0], kind: 'hawb', note: `House bill in ${out[0].ref}` });
    }
    const f = list.rows[0];
    if (f) out.push({ ref: f.flightNo.replace(/\s+/g, ''), kind: 'flight', note: `${f.airline.name} from ${f.otherEnd.city}` });
  } catch { /* fall through to the static examples */ }
  if (!out.length) {
    out.push({ ref: '160-21876304', kind: 'mawb', note: 'Cathay Pacific consol from Hong Kong' }, { ref: 'LNK8763001', kind: 'hawb', note: 'House bill in 160-21876304' }, { ref: 'EK205', kind: 'flight', note: 'Emirates flight' });
  }
  return out;
}

const LIVE_FORMATS = [
  { icon: 'box' as const, title: 'Air waybill (MAWB)', example: '176-12345675', body: '11 digits: a 3-digit airline prefix and an 8-digit serial. The last digit is a check digit, and the dash is optional.' },
  { icon: 'layers' as const, title: 'House bill', example: 'As printed', body: 'The house bill number on your documents, letters and digits. Shows your shipment and the flight it travels on.' },
  { icon: 'plane' as const, title: 'Flight number', example: 'EK 205', body: 'Airline code and number of a flight with Links cargo. We show the nearest date it carried Links shipments.' },
];

const FORMATS = [
  { icon: 'box' as const, title: 'Air waybill (MAWB)', example: '176-12345675', body: '11 digits: a 3-digit airline prefix and an 8-digit serial. The last digit is a check digit, and the dash is optional.' },
  { icon: 'layers' as const, title: 'Links house bill', example: 'LNK0412305', body: '“LNK” followed by 7 digits. Shows the house bill and the consol it travels in.' },
  { icon: 'plane' as const, title: 'Flight number', example: 'EK 205', body: 'Airline code and number. We search today, or the nearest operating day within three days.' },
];

export default async function TrackPage({ searchParams }: PageProps<'/track'>) {
  await connection(); // samples come from today's board
  const [samples, sp] = await Promise.all([loadSamples(), searchParams]);
  // ?ref= prefills the box (operator pages link here with an airline's AWB prefix, e.g. "157-").
  const ref = typeof sp.ref === 'string' ? sp.ref.trim().slice(0, 20) : '';
  const live = capabilities.mode === 'live';
  const formats = live ? LIVE_FORMATS : FORMATS;
  const glossary = live ? LIVE_GLOSSARY : GLOSSARY;
  const tab = /^LNK/i.test(ref) ? 'hawb' : /^[A-Z0-9]{2}\s?\d/i.test(ref) && !/^\d{3}/.test(ref) ? 'flight' : 'mawb';

  return (
    <>
      <PageHero eyebrow="Track" title="Where is my shipment?" intro={live ? 'Enter an air waybill, a house bill or a flight number. You get the flight, the milestones Links has recorded and the expected arrival date.' : 'Enter an air waybill, a Links house bill or a flight number. You get the route, the flights, every milestone and the expected arrival.'} crumbs={[{ label: 'Home', href: '/' }, { label: 'Track' }]}>
        <TrackBox key={ref} variant="hero" autoFocus defaultTab={tab} initialValue={ref} className="max-w-2xl" />
      </PageHero>

      <Section eyebrow="Accepted numbers" title="Three ways to look it up">
        <div className="grid gap-4 md:grid-cols-3">
          {formats.map(f => (
            <Card key={f.title}>
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-mist text-navy"><Icon name={f.icon} size={20} /></span>
              <h3 className="mt-3 text-[16px] font-bold text-ink">{f.title}</h3>
              <div className="num mt-1 text-[24px] font-semibold tracking-[.04em] text-red">{f.example}</div>
              <p className="mt-2 text-[14px] leading-relaxed text-mute">{f.body}</p>
            </Card>
          ))}
        </div>
      </Section>

      {samples.length > 0 && (
      <Section tone="white" eyebrow="Try it" title={live ? 'Recent Links flights' : 'Sample references'} intro={live ? 'Flights that carried Links air imports, from the flight board.' : 'Live from today’s board in sample mode. Click one to see a full result.'}>
        <ul className="grid gap-3 md:grid-cols-2 lg:grid-cols-4">
          {samples.map(s => (
            <li key={`${s.kind}-${s.ref}`}>
              <Link href={s.kind === 'flight' ? `/track/flight/${s.ref}` : `/track/${s.ref}`} className="group block h-full rounded-2xl border border-line bg-white p-4 transition hover:-translate-y-0.5 hover:border-navy hover:shadow-[0_10px_28px_rgba(22,28,70,.12)]">
                <div className="lbl !text-[11px]">{s.kind === 'mawb' ? 'Air waybill' : s.kind === 'hawb' ? 'House bill' : 'Flight'}</div>
                <div className="num mt-1 text-[24px] font-semibold tracking-[.04em] text-ink group-hover:text-navy">{s.ref}</div>
                <div className="mt-1 text-[13px] text-mute">{s.note}</div>
              </Link>
            </li>
          ))}
        </ul>
      </Section>
      )}

      <Section eyebrow="On this device" title="Recently tracked" intro="Kept in your browser only. Nothing is sent to us.">
        <RecentList />
      </Section>

      <Section tone="deep" eyebrow="Glossary" title="Milestone codes" intro={live ? 'Milestones come from Links’ own shipment records. This is what each one means.' : 'Tracking events use IATA cargo message codes. This is what each one means.'}>
        <dl className={`grid gap-4 sm:grid-cols-2 ${live ? 'lg:grid-cols-4' : 'lg:grid-cols-5'}`}>
          {glossary.map(g => (
            <div key={g.code} className="rounded-2xl border border-white/10 bg-white/[.05] p-4">
              <div className="flex items-center justify-between">
                <dt className="board rounded bg-red px-2 py-0.5 text-[15px] font-bold tracking-[.12em] text-white">{g.code}</dt>
                <Icon name={g.icon} size={18} className="text-pale" />
              </div>
              <dd className="mt-3 text-[15px] font-bold text-white">{g.name}</dd>
              <dd className="mt-1 text-[13px] leading-relaxed text-pale">{g.body}</dd>
            </div>
          ))}
        </dl>
      </Section>

      <section className="py-10">
        <Container className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-center">
          <p className="text-[15px] text-mute">Cargo not on the board? The import desk can look it up for you.</p>
          <ArrowLink href="/contact">Contact the import desk</ArrowLink>
        </Container>
      </section>
    </>
  );
}
