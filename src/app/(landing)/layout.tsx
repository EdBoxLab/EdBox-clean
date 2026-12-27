import type { Metadata } from 'next';
import type { ReactNode } from 'react';

export const metadata: Metadata = {
  title: 'EdBox: learning that works',
  description: 'Ask any question and get a real lesson. Upload your notes and get flashcards, quizzes and summaries.',
};

export default function LandingLayout({ children }: { children: ReactNode }) {
  return <div className="desk min-h-screen bg-card">{children}</div>;
}
