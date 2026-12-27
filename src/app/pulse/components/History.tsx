'use client';

import { useEffect, useRef, useState } from 'react';
import { BinIcon, CloseIcon } from '@/components/brand/icons';
import { Genie } from '@/components/brand/Genie';
import type { SavedChat } from '../usePulse';

interface HistoryProps {
  chats: SavedChat[] | null;
  error: string;
  current: string;
  onLoad: () => void;
  onOpen: (id: string) => Promise<boolean>;
  onDelete: (id: string) => void;
  onClose: () => void;
}

const DAY = 86400000;

const groupName = (date: string) => {
  const today = new Date().setHours(0, 0, 0, 0);
  const time = new Date(date).getTime();
  if (time >= today) return 'Today';
  if (time >= today - DAY) return 'Yesterday';
  if (time >= today - 7 * DAY) return 'This week';
  return new Date(date).toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
};

export const History = ({ chats, error, current, onLoad, onOpen, onDelete, onClose }: HistoryProps) => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [confirming, setConfirming] = useState<string | null>(null);
  const [opening, setOpening] = useState<string | null>(null);

  useEffect(() => {
    dialogRef.current?.showModal();
    onLoad();
  }, [onLoad]);

  const open = async (id: string) => {
    setOpening(id);
    if (await onOpen(id)) onClose();
    setOpening(null);
  };

  const groups = new Map<string, SavedChat[]>();
  chats?.forEach((chat) => groups.set(groupName(chat.updated_at), [...(groups.get(groupName(chat.updated_at)) ?? []), chat]));

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      onClick={(event) => event.target === dialogRef.current && onClose()}
      aria-label="Earlier chats"
      className="m-0 ml-auto h-dvh max-h-none w-full max-w-md bg-white p-0 text-foreground backdrop:bg-[#123f3b]/30 open:animate-in open:slide-in-from-right-24 open:fade-in sm:rounded-l-[32px]"
    >
      <div className="flex h-full flex-col">
        <div className="flex items-center justify-between px-6 pb-3 pt-6">
          <h2 className="text-4xl">Earlier chats</h2>
          <button onClick={onClose} aria-label="Close" className="grid h-11 w-11 place-items-center rounded-full bg-secondary hover:bg-accent"><CloseIcon size={20} aria-hidden /></button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-8">
          {error && <p role="alert" className="px-2 py-3 text-destructive">{error}</p>}
          {!chats && !error && <p role="status" className="pen px-2 py-6">Finding them</p>}
          {chats?.length === 0 && (
            <div className="flex flex-col items-center gap-4 py-16 text-center">
              <Genie className="h-20 w-20" />
              <p className="max-w-60">Nothing yet. Anything you ask me will be kept here.</p>
            </div>
          )}
          {[...groups].map(([name, list]) => (
            <section key={name} className="mt-5">
              <h3 className="px-2 font-semibold text-muted-foreground">{name}</h3>
              <ul className="mt-1 space-y-1">
                {list.map(({ id, title }) => (
                  <li key={id} className={`flex items-center rounded-[20px_16px_22px_18px] transition-colors hover:bg-secondary ${id === current ? 'bg-accent' : ''}`}>
                    {confirming === id ? (
                      <>
                        <span className="flex-1 px-3 py-3">Delete this chat?</span>
                        <button onClick={() => { onDelete(id); setConfirming(null); }} className="h-11 px-3 font-semibold text-destructive">Delete</button>
                        <button onClick={() => setConfirming(null)} className="h-11 px-3 font-semibold">Keep</button>
                      </>
                    ) : (
                      <>
                        <button onClick={() => open(id)} disabled={!!opening} className="min-w-0 flex-1 truncate px-3 py-3 text-left font-medium">{opening === id ? 'Opening' : title}</button>
                        <button onClick={() => setConfirming(id)} aria-label={`Delete ${title}`} className="grid h-11 w-11 shrink-0 place-items-center text-muted-foreground hover:text-destructive"><BinIcon size={17} aria-hidden /></button>
                      </>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </div>
    </dialog>
  );
};
