import type { Metadata } from 'next';
import { Hello } from './Hello';

const title = 'Try Genie · EdBox';
const description = 'Ask Genie one of five questions and play with the answer. Free in your browser, no sign-in.';

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: '/learn/' },
  openGraph: { type: 'website', siteName: 'EdBox', url: '/learn/', title, description },
};

export default function LearnPage() {
  return <Hello />;
}
