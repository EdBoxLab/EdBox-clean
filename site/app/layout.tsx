import type { Metadata } from 'next';
import localFont from 'next/font/local';
import type { ReactNode } from 'react';
import '@/app/globals.css';

const onest = localFont({ src: '../../src/fonts/onest.woff2', weight: '100 900', variable: '--font-primary' });
const hedvig = localFont({ src: '../../src/fonts/hedvig.woff2', variable: '--font-hedvig' });
const pen = localFont({ src: '../../src/fonts/pen.woff2', variable: '--font-pen', preload: false });

const title = 'EdBox: what do you want to understand?';
const description = 'Ask anything and Genie draws you something to play with until it makes sense. Free, open source, and powered by the Claude or ChatGPT plan you already have.';

export const metadata: Metadata = {
  metadataBase: new URL('https://edbox.rimbra.live'),
  title,
  description,
  alternates: { canonical: '/' },
  openGraph: { type: 'website', siteName: 'EdBox', url: '/', title, description },
};

export default function SiteLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head><meta name="theme-color" content="#c3cbc2" /></head>
      <body className={`${onest.variable} ${hedvig.variable} ${pen.variable} font-sans antialiased bg-background text-foreground`}>
        <div className="desk min-h-screen">{children}</div>
      </body>
    </html>
  );
}
