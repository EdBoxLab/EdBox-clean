'use client';

import { useState } from 'react';
import Link from 'next/link';
import { BinIcon, PlusIcon } from '@/components/brand/icons';
import { KitCover } from '@/components/brand/KitCover';
import type { StudyKitSummary } from '@/hooks/useDashboardData';

interface KitShelfProps {
  kits: StudyKitSummary[];
  status: 'loading' | 'ready' | 'error';
  limit?: number;
  newHref?: string;
  onDelete: (id: string) => Promise<boolean>;
}

const age = (date: string) => {
  const days = Math.floor((new Date().setHours(23, 59, 59, 999) - new Date(date).getTime()) / 86400000);
  if (days < 1) return 'Today';
  if (days === 1) return 'Yesterday';
  if (days < 7) return `${days} days ago`;
  return new Date(date).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
};

export const KitShelf = ({ kits, status, limit, newHref, onDelete }: KitShelfProps) => {
  const [confirming, setConfirming] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const shown = limit && !showAll ? kits.slice(0, limit) : kits;

  const remove = async (id: string) => {
    setFailed(!await onDelete(id));
    setConfirming(null);
  };

  if (status === 'error') return <p role="alert">We couldn’t load your kits. Refresh the page to try again.</p>;

  return (
    <div>
      {failed && <p role="alert" className="mb-4 font-medium text-destructive">That kit wasn’t deleted. Try again.</p>}
      <ul className="grid grid-cols-2 gap-x-[clamp(14px,2.4vw,32px)] gap-y-9 sm:grid-cols-3 lg:grid-cols-5">
        {newHref && (
          <li>
            <Link href={newHref} className="group grid aspect-[4/5] place-items-center rounded-[10px_26px_24px_12px] bg-white/55 transition-colors hover:bg-white">
              <span className="text-center">
                <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-foreground text-white transition-transform group-hover:rotate-90"><PlusIcon size={26} aria-hidden /></span>
                <span className="mt-4 block text-lg font-semibold">Make a new one</span>
              </span>
            </Link>
          </li>
        )}
        {status === 'loading' && Array.from({ length: 3 }, (_, i) => <li key={i} className="aspect-[4/5] animate-pulse rounded-[10px_26px_24px_12px] bg-foreground/[0.07]" />)}
        {shown.map(({ id, title, contents, createdAt }) => (
          <li key={id} className="group relative">
            <Link href={`/tools/study-kit?id=${id}`} className="block">
              <KitCover id={id} title={title} className="origin-bottom transition-transform duration-300 group-hover:-translate-y-2 group-hover:-rotate-1" />
              <span className="mt-3 block pr-9 font-semibold first-letter:uppercase">{contents.join(', ') || 'Study kit'}</span>
              <span className="block text-[15px] opacity-75">{age(createdAt)}</span>
            </Link>
            {confirming === id ? (
              <div role="group" aria-label={`Delete ${title}?`} className="absolute inset-x-2 top-2 rounded-[18px] bg-white p-3 text-center">
                <p className="font-semibold">Delete this kit?</p>
                <div className="mt-1 flex justify-center gap-1 font-semibold">
                  <button onClick={() => remove(id)} className="h-11 px-3 text-destructive">Delete</button>
                  <button onClick={() => setConfirming(null)} className="h-11 px-3">Keep</button>
                </div>
              </div>
            ) : (
              <button onClick={() => setConfirming(id)} aria-label={`Delete ${title}`} className="absolute bottom-3 right-0 grid h-11 w-11 place-items-center rounded-full opacity-60 transition hover:bg-white hover:text-destructive hover:opacity-100"><BinIcon size={17} aria-hidden /></button>
            )}
          </li>
        ))}
      </ul>
      {limit && kits.length > limit && !showAll && <button onClick={() => setShowAll(true)} className="btn mt-8 bg-white hover:bg-white/70">See all {kits.length}</button>}
    </div>
  );
};
