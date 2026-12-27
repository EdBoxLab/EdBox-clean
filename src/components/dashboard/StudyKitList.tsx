'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Trash2 } from 'lucide-react';
import type { StudyKitSummary } from '@/hooks/useDashboardData';

interface StudyKitListProps {
  kits: StudyKitSummary[];
  status: 'loading' | 'ready' | 'error';
  onDelete: (id: string) => Promise<boolean>;
}

const formatAge = (date: string) => {
  const days = Math.floor((Date.now() - new Date(date).getTime()) / 86400000);
  if (days < 1) return 'Today';
  if (days === 1) return 'Yesterday';
  if (days < 7) return `${days} days ago`;
  return new Date(date).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
};

const describe = ({ contents, createdAt }: StudyKitSummary) => [...contents, formatAge(createdAt)].join(', ');

export const StudyKitList = ({ kits, status, onDelete }: StudyKitListProps) => {
  const [confirming, setConfirming] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  if (status === 'loading') return <div className="h-40 animate-pulse rounded-2xl bg-muted" />;
  if (status === 'error') return <p className="text-muted-foreground">We couldn&apos;t load your study kits. Refresh the page to try again.</p>;
  if (!kits.length) {
    return <p className="max-w-md text-muted-foreground">Your study kits will show up here. Upload your class notes and EdBox turns them into flashcards, quizzes and summaries.</p>;
  }

  const [latest, ...rest] = kits;

  const remove = async (id: string) => {
    setFailed(!await onDelete(id));
    setConfirming(null);
  };

  return (
    <div>
      <Link href={`/tools/study-kit?id=${latest.id}`} className="group flex items-center gap-4 rounded-2xl bg-foreground p-6 text-background">
        <span className="min-w-0 flex-1">
          <span className="line-clamp-2 text-xl font-semibold leading-snug">{latest.title}</span>
          <span className="mt-1.5 block text-sm opacity-75">{describe(latest)}</span>
        </span>
        <span className="flex h-11 shrink-0 items-center gap-2 rounded-xl bg-background px-4 text-[15px] font-semibold text-foreground">
          Study <ArrowRight size={18} className="transition-transform group-hover:translate-x-0.5" aria-hidden />
        </span>
      </Link>

      {failed && <p role="alert" className="mt-3 text-sm text-destructive">That study kit wasn&apos;t deleted. Try again.</p>}

      <ul className="mt-2 divide-y divide-border">
        {rest.slice(0, 6).map((kit) => (
          <li key={kit.id} className="group flex items-center gap-2">
            <Link href={`/tools/study-kit?id=${kit.id}`} className="min-w-0 flex-1 rounded-lg py-3.5 pl-1">
              <span className="block truncate font-medium group-hover:text-primary">{kit.title}</span>
              <span className="mt-0.5 block text-sm text-muted-foreground">{describe(kit)}</span>
            </Link>
            {confirming === kit.id ? (
              <span className="flex shrink-0 gap-1 text-sm font-semibold">
                <button onClick={() => remove(kit.id)} className="h-10 rounded-lg px-3 text-destructive hover:bg-muted">Delete</button>
                <button onClick={() => setConfirming(null)} className="h-10 rounded-lg px-3 hover:bg-muted">Keep</button>
              </span>
            ) : (
              <button
                onClick={() => setConfirming(kit.id)}
                aria-label={`Delete ${kit.title}`}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-destructive"
              >
                <Trash2 size={17} aria-hidden />
              </button>
            )}
          </li>
        ))}
      </ul>
      {rest.length > 6 && <Link href="/tools/study-kit" className="mt-3 inline-block py-2 font-semibold text-primary">See all {kits.length} study kits</Link>}
    </div>
  );
};
