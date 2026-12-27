'use client';

import type { ReactNode } from 'react';
import 'katex/dist/katex.min.css';
import { TopBar } from '@/components/TopBar';
import { Toaster } from '@/components/ui/toaster';

export default function MainAppLayout({ children }: { children: ReactNode }) {
  return (
    <div className="desk relative min-h-screen bg-background">
      <TopBar />
      <main className="min-h-screen overflow-x-clip pb-20 lg:pb-0">{children}</main>
      <Toaster />
    </div>
  );
}
