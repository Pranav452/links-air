import { Container, Notice, PageHero, Section } from '@/components/ui';
import { TrackBox, type TrackTab } from '@/components/TrackBox';
import { capabilities } from '@/lib/source';

/** Friendly panel for a number that does not validate. TrackBox is prefilled so it can be fixed in place. */
export function TrackError({ input, code, error, tab = 'mawb' }: { input: string; code?: 'invalid_format' | 'check_digit'; error: string; tab?: TrackTab }) {
  return (
    <>
      <PageHero eyebrow="Track" title="That number does not look right" intro="We check every reference before looking it up, so typos are caught early." crumbs={[{ label: 'Home', href: '/' }, { label: 'Track', href: '/track' }, { label: input || 'Reference' }]} />
      <Section>
        <Container className="!px-0">
          <div className="mx-auto grid max-w-4xl gap-6 lg:grid-cols-[1.1fr_.9fr]">
            <div className="grid content-start gap-4">
              <Notice tone="bad"><strong className="font-semibold">{error}</strong></Notice>
              <TrackBox defaultTab={tab} initialValue={input} autoFocus />
            </div>
            <div className="rounded-2xl border border-line bg-white p-5 shadow-[0_4px_18px_rgba(22,28,70,.06)] sm:p-6">
              <h2 className="text-[16px] font-bold text-ink">{code === 'check_digit' ? 'About the check digit' : 'Accepted formats'}</h2>
              {code === 'check_digit' ? (
                <>
                  <p className="mt-2 text-[14px] leading-relaxed text-mute">The last digit of an air waybill is a check digit. Take the first seven digits of the 8-digit serial number, divide by 7 and keep the remainder: that remainder must equal the last digit.</p>
                  <p className="mt-3 rounded-xl bg-ice px-3.5 py-3 text-[13.5px] text-ink">Example: <span className="num text-[16px] font-semibold">176-1234567<span className="text-red">5</span></span>. 1234567 ÷ 7 leaves a remainder of 5, so the serial ends in 5.</p>
                </>
              ) : (
                <ul className="mt-3 grid gap-3 text-[14px] text-mute">
                  <li><span className="num text-[16px] font-semibold text-ink">176-12345675</span><br />Air waybill: 3-digit airline prefix and 8-digit serial, dash optional.</li>
                  {capabilities.hawbFormat === 'free'
                    ? <li><span className="text-[16px] font-semibold text-ink">House bill</span><br />The house bill number on your documents, letters and digits, on the House bill tab.</li>
                    : <li><span className="num text-[16px] font-semibold text-ink">LNK0412305</span><br />Links house bill: LNK followed by 7 digits.</li>}
                  <li><span className="num text-[16px] font-semibold text-ink">EK 205</span><br />Flight number, on the Flight tab.</li>
                </ul>
              )}
            </div>
          </div>
        </Container>
      </Section>
    </>
  );
}
