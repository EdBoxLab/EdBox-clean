'use client';

import { useEffect, useRef, useState } from 'react';
import { Genie } from '@/components/brand/Genie';
import { Markdown } from '@/components/Markdown';
import type { ChatMessage } from '../types';
import styles from '../pulse.module.css';
import { Composer } from './Composer';

interface ConversationProps {
  messages: ChatMessage[];
  isThinking: boolean;
  isDrawing: boolean;
  live: 'off' | 'on' | 'paused';
  onAsk: (text: string) => void;
  onToggleLive: () => void;
}

const FOLLOW_UPS = ['Say it simpler', 'Show me an example', 'Quiz me on this'];

const Thinking = () => {
  const [isSlow, setIsSlow] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setIsSlow(true), 6000);
    return () => clearTimeout(timer);
  }, []);

  return (
    <div role="status" className="flex items-end gap-3">
      <Genie className="h-14 w-14 shrink-0" isThinking />
      <span className="pen">{isSlow ? 'Writing it out for you' : 'Hmm, let me think'}</span>
    </div>
  );
};

const Message = ({ role, text }: ChatMessage) => {
  if (role === 'user') return <p className={styles.you}>{text}</p>;
  if (role === 'system') return <p role="alert" className="font-medium text-destructive">{text}</p>;
  return (
    <div className="flex gap-3">
      <Genie className="h-10 w-10 shrink-0" />
      <Markdown className="min-w-0 flex-1 pt-1.5 text-[1.05rem] prose-p:my-0 prose-p:leading-relaxed [&_p+p]:mt-3">{text}</Markdown>
    </div>
  );
};

export const Conversation = ({ messages, isDrawing, ...composer }: ConversationProps) => {
  const { isThinking, onAsk } = composer;
  const [text, setText] = useState('');
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages, isThinking, isDrawing]);

  return (
    <>
      <div ref={listRef} className={styles.said}>
        <div className="space-y-7">
          {!messages.length && !isThinking && (
            <div className="flex items-end gap-3"><Genie className="h-14 w-14 shrink-0" /><span className="pen">I’m here if you get stuck</span></div>
          )}
          {messages.map((message) => <Message key={message.id} {...message} />)}
          {isThinking && messages.at(-1)?.role !== 'model' && <Thinking />}
          {isDrawing && <div role="status" className="flex items-end gap-3"><Genie className="h-14 w-14 shrink-0" isThinking /><span className="pen">Drawing you something to play with</span></div>}
        </div>
      </div>
      {!isThinking && messages.at(-1)?.role === 'model' && (
        <div className="mb-2 flex flex-wrap gap-x-5 px-1.5">
          {FOLLOW_UPS.map((prompt) => (
            <button key={prompt} onClick={() => onAsk(prompt)} className="py-1.5 font-semibold text-genie transition-colors hover:text-foreground">{prompt}</button>
          ))}
        </div>
      )}
      <Composer text={text} onChange={setText} {...composer} />
    </>
  );
};
