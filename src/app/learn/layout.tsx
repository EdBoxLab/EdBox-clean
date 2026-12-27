import type { Metadata } from 'next';
import type { ReactNode } from 'react';

export const metadata: Metadata = { title: 'Lesson' };

export default function LearnLayout({ children }: { children: ReactNode }) {
  return <div className="desk h-dvh overflow-hidden bg-white">{children}</div>;
}
