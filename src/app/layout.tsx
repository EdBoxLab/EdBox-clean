import '@/lib/polyfills';
import type { Metadata } from "next";
import localFont from "next/font/local";
import { Analytics } from "@vercel/analytics/next";
import "./globals.css";
import { seoConfig } from "@/lib/seo/config";
import { OrganizationSchema, WebsiteSchema, SoftwareApplicationSchema } from "@/lib/seo/structured-data";
import ClientLayout from "./ClientLayout";
import { SpeedInsights } from "@vercel/speed-insights/next"
const onest = localFont({ src: '../fonts/onest.woff2', weight: '100 900', variable: '--font-primary' });
const hedvig = localFont({ src: '../fonts/hedvig.woff2', variable: '--font-hedvig' });
const pen = localFont({ src: '../fonts/pen.woff2', variable: '--font-pen', preload: false });

export const metadata: Metadata = {
  metadataBase: new URL(seoConfig.siteUrl),
  title: {
    default: seoConfig.defaultTitle,
    template: `%s | ${seoConfig.siteName}`,
  },
  description: seoConfig.defaultDescription,
  keywords: seoConfig.defaultKeywords,
  authors: [{ name: seoConfig.author.name, url: seoConfig.author.url }],
  creator: seoConfig.siteName,
  publisher: seoConfig.siteName,
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-video-preview': -1,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
  openGraph: {
    type: 'website',
    locale: 'en_US',
    url: seoConfig.siteUrl,
    siteName: seoConfig.siteName,
    title: seoConfig.defaultTitle,
    description: seoConfig.defaultDescription,
    images: [
      {
        url: seoConfig.ogImage,
        width: 1200,
        height: 630,
        alt: `${seoConfig.siteName} - Learning That Actually Works`,
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    site: seoConfig.twitterHandle,
    creator: seoConfig.twitterHandle,
    title: seoConfig.defaultTitle,
    description: seoConfig.defaultDescription,
    images: [seoConfig.ogImage],
  },
  alternates: {
    canonical: seoConfig.siteUrl,
  },
  category: 'education',
  classification: 'Educational Technology',
  applicationName: seoConfig.siteName,
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: seoConfig.siteName,
  },
  formatDetection: {
    telephone: false,
  },
  verification: {
    google: 'YzGOxq7ul48yIOan9gd3sigS4kTp-9aiimYHo01po0s',
  },
  manifest: '/manifest.json',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark" suppressHydrationWarning>
      <head>
        <meta name="theme-color" content="#c3cbc2" />

        {/* Apple PWA - Enhanced */}
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="default" />
        <meta name="apple-mobile-web-app-title" content="EdBox" />
        <link rel="apple-touch-icon" href="/icon-512.png" />

        {/* Verification */}
        <meta name="google-site-verification" content="YzGOxq7ul48yIOan9gd3sigS4kTp-9aiimYHo01po0s" />

        {/* AdSense - For Verification */}
        <script
          async
          src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-7134321558578802"
          crossOrigin="anonymous"
        />

        {/* Structured Data - EdBox Brand */}
        <OrganizationSchema />
        <WebsiteSchema />
        <SoftwareApplicationSchema />
      </head>
      <body className={`${onest.variable} ${hedvig.variable} ${pen.variable} font-sans antialiased bg-background text-foreground`}>
        <ClientLayout>{children}</ClientLayout>
        <Analytics />
        <SpeedInsights />
      </body>
    </html>
  );
}