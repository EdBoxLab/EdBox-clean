'use client';

import { useEffect, useState, type ComponentType, type ReactNode } from 'react';
import Link from 'next/link';
import { Genie } from '@/components/brand/Genie';
import { BackIcon } from '@/components/brand/icons';
import { Board } from './components/Board';
import { Conversation } from './components/Conversation';
import styles from './pulse.module.css';
import type { ChatMessage, PulseWindow } from './types';

interface RoomProps {
  messages: ChatMessage[];
  boards: PulseWindow[];
  activeId: string | null;
  isThinking: boolean;
  isDrawing: boolean;
  live?: 'off' | 'on' | 'paused';
  home: { href: string; label: string };
  tools?: ReactNode;
  choices?: string[];
  placeholder?: string;
  scenes?: Record<string, ComponentType>;
  onAsk: (text: string, visibleText?: string) => void;
  onToggleLive?: () => void;
  onSelect: (id: string) => void;
  onClose: (id: string) => void;
  onUpdate: (id: string, data: Record<string, unknown>) => void;
  onRunCode: (code: string, language: string) => void;
}

export const Room = ({ messages, boards, activeId, isThinking, isDrawing, live = 'off', home, tools, choices, placeholder, scenes, onAsk, onToggleLive, onSelect, ...board }: RoomProps) => {
  const [view, setView] = useState<'chat' | 'board'>('chat');
  const hasBoard = boards.length > 0;
  const isGuided = !!choices;

  useEffect(() => {
    if (!isGuided) setView(boards.length ? 'board' : 'chat');
  }, [boards.length, isGuided]);

  const open = (id: string) => {
    onSelect(id);
    setView('board');
  };

  return (
    <div className={styles.room}>
      <header className="flex items-center justify-between gap-2 px-[clamp(8px,1.6vw,28px)] py-3">
        <Link href={home.href} className="flex h-11 items-center gap-2 rounded-full px-3 font-semibold transition-colors hover:bg-white">
          <BackIcon size={20} aria-hidden /> <span className="max-sm:sr-only">{home.label}</span>
        </Link>

        {hasBoard && (
          <div role="group" aria-label="What to show" className="flex rounded-[28px_23px_30px_25px] bg-accent p-1 md:hidden">
            {(['chat', 'board'] as const).map((option) => (
              <button key={option} onClick={() => setView(option)} aria-pressed={view === option} className="h-9 rounded-[22px_18px_24px_19px] px-4 font-semibold aria-pressed:bg-foreground aria-pressed:text-white">
                {option === 'chat' ? 'Genie' : 'Lesson'}
              </button>
            ))}
          </div>
        )}

        <div className="flex">{tools}</div>
      </header>

      <main className={`${styles.desk} ${hasBoard ? styles.split : ''} ${view === 'board' ? styles.reading : ''}`}>
        <section aria-label="Chat with Genie" className={styles.talk}>
          <Conversation messages={messages} isThinking={isThinking} isDrawing={isDrawing} live={live} choices={choices} placeholder={placeholder} onAsk={onAsk} onToggleLive={onToggleLive} onOpen={isGuided ? open : undefined} />
        </section>
        {hasBoard && <Board boards={boards} activeId={activeId} scenes={scenes} onAsk={onAsk} onSelect={onSelect} {...board} />}
        {hasBoard && isGuided && view === 'board' && (
          <button onClick={() => setView('chat')} className="btn btn-fill mt-2.5 gap-3 md:hidden"><Genie className="h-7 w-7" /> Back to Genie</button>
        )}
      </main>
    </div>
  );
};
