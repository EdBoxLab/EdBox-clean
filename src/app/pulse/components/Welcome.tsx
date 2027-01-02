'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { DropField } from '@/components/brand/DropField';
import { Genie } from '@/components/brand/Genie';
import { WindowType } from '../types';
import type { SavedChat } from '../usePulse';
import styles from '../pulse.module.css';
import { Choices } from './Choices';
import { Composer } from './Composer';

interface WelcomeProps {
  bar: ReactNode;
  starters?: string[];
  note?: ReactNode;
  placeholder?: string;
  isGuided?: boolean;
  isThinking: boolean;
  live: 'off' | 'on' | 'paused';
  onAsk: (text: string) => void;
  onToggleLive?: () => void;
  onOpenTool?: (type: WindowType, label: string) => void;
  chats?: SavedChat[];
  onOpenChat?: (id: string) => Promise<boolean>;
  onBrowse?: () => void;
}

const STARTERS = [
  'Help me solve 2x² + 5x − 3 = 0',
  'Quiz me on the First World War',
  'Teach me loops in Python',
];

const TOOLS: [WindowType, string][] = [
  [WindowType.SMART_BOARD, 'Whiteboard'],
  [WindowType.NOTE_WRITER, 'Notes'],
  [WindowType.CODE_EDITOR, 'Code editor'],
];

const link = 'py-1.5 text-left font-semibold text-genie transition-colors hover:text-foreground';

const place = (width: number, height: number, portrait: boolean) => portrait
  ? { x: width / 2, y: height * 0.26, scale: Math.min(width * 0.27, height * 0.14) }
  : { x: width * 0.755, y: height * 0.5, scale: Math.min(width * 0.135, height * 0.27) };

const placeHigh: typeof place = (width, height, portrait) => portrait
  ? { x: width / 2, y: height * 0.19, scale: Math.min(width * 0.2, height * 0.085) }
  : place(width, height, portrait);

export const Welcome = ({ bar, starters = STARTERS, note, isGuided = false, onOpenTool, chats = [], onOpenChat, onBrowse, ...composer }: WelcomeProps) => {
  const [text, setText] = useState('');
  const [spelled, setSpelled] = useState('');

  useEffect(() => {
    const timer = setTimeout(() => setSpelled(text), 260);
    return () => clearTimeout(timer);
  }, [text]);

  return (
    <div className="relative">
      {bar}
      <main className={styles.welcome}>
        <DropField text={spelled} place={isGuided ? placeHigh : place} />
        <div className={styles.hello}>
          <Genie className={`mb-3 h-16 w-16 sm:h-20 sm:w-20 ${isGuided ? 'max-sm:hidden' : ''}`} />
          <h1>What are you stuck on?</h1>
          {isGuided && <Choices options={starters} onPick={composer.onAsk} className="mt-6" />}
          <div className="mt-6"><Composer text={text} onChange={setText} {...composer} /></div>
          {!isGuided && <div className="mt-4 flex flex-wrap gap-x-6">
            {starters.map((prompt) => <button key={prompt} onClick={() => composer.onAsk(prompt)} className={link}>{prompt}</button>)}
          </div>}
          <p role="status" className={note ? 'mt-3' : ''}>{note}</p>
          {chats.length > 0 && (
            <div className="mt-5">
              <p className="text-muted-foreground">Carry on with</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {chats.slice(0, 3).map(({ id, title }) => (
                  <button key={id} onClick={() => onOpenChat?.(id)} className="max-w-[15rem] truncate rounded-[20px_16px_22px_18px] bg-secondary px-4 py-2.5 font-medium transition-colors hover:bg-accent">{title}</button>
                ))}
                <button onClick={onBrowse} className="px-2 font-semibold text-genie transition-colors hover:text-foreground">All chats</button>
              </div>
            </div>
          )}
          {onOpenTool && <div className="mt-5 flex flex-wrap items-baseline gap-x-5 text-muted-foreground">
            <span>Or open</span>
            {TOOLS.map(([type, label]) => <button key={type} onClick={() => onOpenTool(type, label)} className={link}>{label}</button>)}
          </div>}
        </div>
      </main>
    </div>
  );
};
