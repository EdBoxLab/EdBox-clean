import { redirect } from 'next/navigation';
import { Growing } from './Growing';

export default async function LearnPage({ searchParams }: { searchParams: Promise<{ ask?: string | string[] }> }) {
  const { ask } = await searchParams;
  const topic = (Array.isArray(ask) ? ask[0] : ask)?.trim();
  if (!topic) redirect('/dashboard');
  return <Growing topic={topic.slice(0, 600)} />;
}
