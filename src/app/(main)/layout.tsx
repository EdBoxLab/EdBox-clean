'use client';

import type { ReactNode } from 'react';
import Script from 'next/script';
import 'katex/dist/katex.min.css';
import { AppTour } from '@/components/AppTour';
import SideMenu from '@/components/SideMenu';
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
      <div className="desk min-h-screen bg-background">
        <AppTour />
        <SideMenu />
        <main className="min-h-screen overflow-x-hidden pb-20 lg:pb-0 lg:pl-60">{children}</main>
        <Toaster />
      </div>
    </>
  );
}
