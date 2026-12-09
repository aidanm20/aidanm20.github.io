import type { Metadata, Viewport } from 'next';
import { Imperial_Script, Sedgwick_Ave_Display, DM_Mono, Inter_Tight } from 'next/font/google';
import { SITE } from '@/content';
import './globals.css';

/* Fonts are downloaded at build time and served from this site (no Google Fonts requests at runtime). */
const script = Imperial_Script({ weight: '400', subsets: ['latin'], variable: '--font-script', display: 'swap' });
const accent = Sedgwick_Ave_Display({ weight: '400', subsets: ['latin'], variable: '--font-accent', display: 'swap' });
const mono = DM_Mono({ weight: ['400', '500'], subsets: ['latin'], variable: '--font-mono', display: 'swap' });
const sans = Inter_Tight({ subsets: ['latin'], variable: '--font-sans', display: 'swap' });

export const metadata: Metadata = {
  metadataBase: new URL('https://aidanm20.github.io'),
  title: SITE.title,
  description: SITE.description,
  openGraph: { title: SITE.title, description: SITE.description, type: 'website', images: [{ url: '/og.png', width: 1200, height: 630, alt: SITE.title }] },
  twitter: { card: 'summary_large_image', title: SITE.title, description: SITE.description, images: ['/og.png'] },
  robots: { index: true, follow: true },
};

/* Content-Security-Policy as a <meta> tag (GitHub Pages can't send it as a header). Everything (fonts, three.js,
   models) is served from this site, so it only needs 'self'. Next.js's inline bootstrap needs 'unsafe-inline';
   'wasm-unsafe-eval' is for the meshopt model decoder (it does not allow JS eval). Production only: hot reload needs eval. */
const CSP = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'",
  "style-src 'self' 'unsafe-inline'",
  "font-src 'self'",
  "img-src 'self' data: blob:",
  "connect-src 'self' data: blob:",
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'none'",
  "upgrade-insecure-requests",
].join('; ');

export const viewport: Viewport = { themeColor: '#eef5fb', width: 'device-width', initialScale: 1 };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${script.variable} ${accent.variable} ${mono.variable} ${sans.variable}`}>
      <head>{process.env.NODE_ENV === 'production' && <meta httpEquiv="Content-Security-Policy" content={CSP} />}</head>
      <body>{children}</body>
    </html>
  );
}
