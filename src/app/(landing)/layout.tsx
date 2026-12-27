import type { Metadata } from 'next';
import type { ReactNode } from 'react';

export const metadata: Metadata = {
  title: 'EdBox: what do you want to understand?',
  description: 'Ask anything and EdBox draws it, explains it your way, and lets you play with it. What you learn grows on your own island.',
};

export default function LandingLayout({ children }: { children: ReactNode }) {
  return <div className="desk min-h-screen">{children}</div>;
}
