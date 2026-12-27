'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Cover } from '@/components/brand/Cover';
import { PlusIcon } from '@/components/brand/icons';

interface SavedChat {
  id: string;
  title: string;
  updated_at: string;
}

const SHOWN = 9;
const SHAPE = 'aspect-[4/5] rounded-[10px_26px_24px_12px]';

const age = (date: string) => {
  const days = Math.floor((new Date().setHours(23, 59, 59, 999) - new Date(date).getTime()) / 86400000);
  if (days < 1) return 'Today';
  if (days === 1) return 'Yesterday';
  if (days < 7) return `${days} days ago`;
  return new Date(date).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
};

export const ChatShelf = () => {
  const [chats, setChats] = useState<SavedChat[] | null>(null);
  const [hasFailed, setHasFailed] = useState(false);
  const [showAll, setShowAll] = useState(false);

  useEffect(() => {
    let isCurrent = true;
    fetch('/api/genie-chats')
      .then((response) => response.ok ? response.json() : Promise.reject(new Error('Could not load chats')))
      .then(({ chats: found }) => isCurrent && setChats(found))
      .catch(() => isCurrent && setHasFailed(true));
    return () => { isCurrent = false; };
  }, []);

  return (
    <div>
      {hasFailed && <p role="alert" className="mb-6">We couldn’t load your chats. Refresh the page to try again.</p>}
      <ul className="grid grid-cols-2 gap-x-[clamp(14px,2.4vw,32px)] gap-y-9 sm:grid-cols-3 lg:grid-cols-5">
        <li>
          <Link href="/pulse?new=1" className={`group grid place-items-center bg-white/55 transition-colors hover:bg-white ${SHAPE}`}>
            <span className="text-center">
              <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-foreground text-white transition-transform group-hover:rotate-90"><PlusIcon size={26} aria-hidden /></span>
              <span className="mt-4 block text-lg font-semibold">Ask Genie</span>
            </span>
          </Link>
        </li>
        {!chats && !hasFailed && Array.from({ length: 3 }, (_, index) => <li key={index} className={`animate-pulse bg-foreground/[0.07] ${SHAPE}`} />)}
        {chats?.slice(0, showAll ? undefined : SHOWN).map(({ id, title, updated_at }) => (
          <li key={id}>
            <Link href={`/pulse?chat=${id}`} className="group block">
              <Cover id={id} title={title} className="origin-bottom transition-transform duration-300 group-hover:-translate-y-2 group-hover:-rotate-1" />
              <span className="mt-3 block text-[15px] opacity-75">{age(updated_at)}</span>
            </Link>
          </li>
        ))}
      </ul>
      {!showAll && chats && chats.length > SHOWN && <button onClick={() => setShowAll(true)} className="btn mt-8 bg-white hover:bg-white/70">See all {chats.length}</button>}
    </div>
  );
};
