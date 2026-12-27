'use client';

import { useEffect, useState } from 'react';
import { DropField } from '@/components/brand/DropField';
import { Genie } from '@/components/brand/Genie';
import { TopBar } from '@/components/TopBar';
import { WindowType } from '../types';
import styles from '../pulse.module.css';
import { Composer } from './Composer';

interface WelcomeProps {
  isThinking: boolean;
  live: 'off' | 'on' | 'paused';
  onAsk: (text: string) => void;
  onToggleLive: () => void;
  onOpenTool: (type: WindowType, label: string) => void;
  onPickCourse: () => void;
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

export const Welcome = ({ onOpenTool, onPickCourse, ...composer }: WelcomeProps) => {
  const [text, setText] = useState('');
  const [spelled, setSpelled] = useState('');

  useEffect(() => {
    const timer = setTimeout(() => setSpelled(text), 260);
    return () => clearTimeout(timer);
  }, [text]);

  return (
    <div className="relative">
      <TopBar />
      <main className={styles.welcome}>
        <DropField text={spelled} place={place} />
        <div className={styles.hello}>
          <Genie className="mb-3 h-16 w-16 sm:h-20 sm:w-20" />
          <h1>What are you stuck on?</h1>
          <div className="mt-6"><Composer text={text} onChange={setText} {...composer} /></div>
          <div className="mt-4 flex flex-wrap gap-x-6">
            {STARTERS.map((prompt) => <button key={prompt} onClick={() => composer.onAsk(prompt)} className={link}>{prompt}</button>)}
          </div>
          <div className="mt-5 flex flex-wrap items-baseline gap-x-5 text-muted-foreground">
            <span>Or open</span>
            {TOOLS.map(([type, label]) => <button key={type} onClick={() => onOpenTool(type, label)} className={link}>{label}</button>)}
            <button onClick={onPickCourse} className={link}>My courses</button>
          </div>
        </div>
      </main>
    </div>
  );
};
