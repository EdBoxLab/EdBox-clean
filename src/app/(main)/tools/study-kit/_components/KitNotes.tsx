'use client';

import { useCallback, useState } from 'react';
import { GenieSidePanel } from '@/components/GenieSidePanel';
import { Sheet } from '@/components/Sheet';
import { TextSelectionTooltip } from '@/components/TextSelectionTooltip';

export type NoteSet = Record<string, string>;

const NOTES = [['deepExplanation', 'Explained'], ['cheatsheet', 'Cheatsheet'], ['application', 'In real life'], ['tables', 'Tables']];

export const KitNotes = ({ notes }: { notes: NoteSet }) => {
  const available = NOTES.filter(([id]) => notes[id]?.trim());
  const [active, setActive] = useState(available[0]?.[0] ?? '');
  const [asked, setAsked] = useState('');
  const [isCopied, setIsCopied] = useState(false);
  const ask = useCallback((text: string) => setAsked(text), []);
  const text = notes[active] ?? '';

  const copy = async () => {
    await navigator.clipboard.writeText(text);
    setIsCopied(true);
    setTimeout(() => setIsCopied(false), 1800);
  };

  return (
    <div>
      <TextSelectionTooltip onAskGenie={ask} />
      <GenieSidePanel isOpen={!!asked} onClose={() => setAsked('')} contextText={asked} />
      <div className="flex flex-wrap items-center gap-1.5">
        {available.length > 1 && available.map(([id, name]) => (
          <button key={id} aria-pressed={active === id} onClick={() => setActive(id)} className="h-11 rounded-[20px_16px_22px_18px] bg-secondary px-4 font-semibold transition-colors hover:bg-accent aria-pressed:bg-foreground aria-pressed:text-white">{name}</button>
        ))}
        <button onClick={copy} className="ml-auto h-11 px-3 font-semibold text-genie hover:text-foreground">{isCopied ? 'Copied' : 'Copy'}</button>
      </div>
      <p className="mt-4 text-muted-foreground">Highlight anything and Genie will explain it.</p>
      <div key={active} className="mt-8"><Sheet>{text}</Sheet></div>
    </div>
  );
};
