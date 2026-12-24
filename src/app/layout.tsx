import type { Metadata, Viewport } from 'next';
import { Bodoni_Moda, Inter_Tight, Roboto_Condensed } from 'next/font/google';
import type { ReactNode } from 'react';
import { site } from '@/content/site';
import './globals.css';

const condensed = Roboto_Condensed({
  subsets: ['latin'],
  style: ['normal', 'italic'],
  weight: ['400', '700'],
  variable: '--font-condensed',
});

const wordmarkSerif = Bodoni_Moda({
  subsets: ['latin'],
  style: 'italic',
  weight: '400',
  variable: '--font-wordmark-serif',
});

const wordmarkSans = Inter_Tight({
  subsets: ['latin'],
  weight: '600',
  variable: '--font-wordmark-sans',
});

export const metadata: Metadata = {
  // Set NEXT_PUBLIC_SITE_URL when building for the real address, so shared links show the picture.
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3200'),
  title: { default: `${site.name}, ${site.role}`, template: `%s, ${site.name}` },
  description: site.description,
  openGraph: { title: `${site.name}, ${site.role}`, description: site.description, type: 'profile' },
};

export const viewport: Viewport = { themeColor: '#020202', colorScheme: 'dark' };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${condensed.variable} ${wordmarkSerif.variable} ${wordmarkSans.variable}`}>
      <body>{children}</body>
    </html>
  );
}
