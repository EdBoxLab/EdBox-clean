'use client';

import type { ReactNode } from 'react';
import Script from 'next/script';
import 'katex/dist/katex.min.css';
import { AppTour } from '@/components/AppTour';
import { TopBar } from '@/components/TopBar';
import { Toaster } from '@/components/ui/toaster';

declare global {
  interface Window {
    Supademo?: {
      open: (demoId: string) => void;
    };
  }
}

export default function MainAppLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <Script src="https://script.supademo.com/supademo.js" strategy="lazyOnload" />
      <div className="desk relative min-h-screen bg-background">
        <AppTour />
        <TopBar />
        <main className="min-h-screen overflow-x-clip pb-20 lg:pb-0">{children}</main>
        <Toaster />
      </div>
    </>
  );
}
