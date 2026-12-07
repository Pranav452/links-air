import type { Metadata, Viewport } from 'next';
import { Barlow, Barlow_Condensed } from 'next/font/google';
import { connection } from 'next/server';
import { SiteHeader } from '@/components/SiteHeader';
import { SiteConfigProvider } from '@/components/SiteConfig';
import { SiteFooter } from '@/components/SiteFooter';
import { capabilities, isSample, source } from '@/lib/source';
import { SITE } from '@/lib/site';
import './globals.css';

const barlow = Barlow({ subsets: ['latin'], weight: ['500', '600', '700'], variable: '--font-barlow', display: 'swap' });
const barlowCondensed = Barlow_Condensed({ subsets: ['latin'], weight: ['500', '600', '700'], variable: '--font-barlow-condensed', display: 'swap' });

export const metadata: Metadata = {
  title: { default: `${SITE.name} — air cargo consolidation worldwide`, template: `%s · ${SITE.name}` },
  description: SITE.description,
  applicationName: SITE.name,
  // app/icon.svg is the favicon (file convention, served at /icon.svg).
  icons: { icon: [{ url: '/icon.svg', type: 'image/svg+xml' }] },
  openGraph: { title: SITE.name, description: SITE.description, siteName: SITE.name, type: 'website', locale: 'en_GB' },
  robots: isSample ? { index: false, follow: false } : undefined,
};

export const viewport: Viewport = { themeColor: '#2D3688', width: 'device-width', initialScale: 1 };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // Live data changes all the time: render every page per request (no build-time prerender, no DB at build).
  if (!isSample) await connection();
  // Gateways are data: top few by volume for the header bar and footer. Fail soft to none.
  const gateways = await source.listGateways().catch(() => []);
  return (
    <html lang="en" className={`${barlow.variable} ${barlowCondensed.variable}`}>
      <body className="flex min-h-dvh flex-col">
        <SiteConfigProvider value={capabilities}>
          <SiteHeader sample={isSample} gateways={gateways.slice(0, 5)} />
          <main id="main" className="flex-1">{children}</main>
          <SiteFooter sample={isSample} gateways={gateways.slice(0, 8)} />
        </SiteConfigProvider>
      </body>
    </html>
  );
}
