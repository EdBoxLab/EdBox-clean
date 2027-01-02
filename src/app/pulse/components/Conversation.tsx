'use client';

import { useEffect, useRef, useState } from 'react';
import { Genie } from '@/components/brand/Genie';
import { Markdown } from '@/components/Markdown';
import type { ChatMessage } from '../types';
import styles from '../pulse.module.css';
import { Choices } from './Choices';
import { Composer } from './Composer';

interface ConversationProps {
  messages: ChatMessage[];
  isThinking: boolean;
  isDrawing: boolean;
  live: 'off' | 'on' | 'paused';
  onAsk: (text: string) => void;
  onToggleLive?: () => void;
  choices?: string[];
  placeholder?: string;
  onOpen?: (boardId: string) => void;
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

const Message = ({ role, text, attachments, onOpen }: ChatMessage & Pick<ConversationProps, 'onOpen'>) => {
  if (role === 'user') return <p className={styles.you}>{text}</p>;
  if (role === 'system') return <p role="alert" className="font-medium text-destructive">{text}</p>;
  return (
    <div className="flex gap-3">
      <Genie className="h-10 w-10 shrink-0" />
      <div className="min-w-0 flex-1 pt-1.5">
        <Markdown className="text-[1.05rem] prose-p:my-0 prose-p:leading-relaxed prose-a:text-genie prose-a:no-underline hover:prose-a:text-foreground [&_p+p]:mt-3">{text}</Markdown>
        {attachments && onOpen && (
          <div className="mt-3 flex flex-wrap gap-2">
            {attachments.map(({ widgetId, label }, index) => (
              <button key={widgetId} onClick={() => onOpen(widgetId)} className={`btn min-h-11 px-4 py-2 ${index ? 'bg-white hover:bg-[#c3dacf]' : 'btn-fill'}`}>{label}</button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export const Conversation = ({ messages, isDrawing, choices, onOpen, ...composer }: ConversationProps) => {
  const { isThinking, onAsk } = composer;
  const [text, setText] = useState('');
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages, isThinking, isDrawing, choices?.length]);

  return (
    <>
      <div ref={listRef} className={styles.said}>
        <div className="space-y-7">
          {!messages.length && !isThinking && (
            <div className="flex items-end gap-3"><Genie className="h-14 w-14 shrink-0" /><span className="pen">I’m here if you get stuck</span></div>
          )}
          {messages.map((message) => <Message key={message.id} {...message} onOpen={onOpen} />)}
          {isThinking && messages.at(-1)?.role !== 'model' && <Thinking />}
          {isDrawing && <div role="status" className="flex items-end gap-3"><Genie className="h-14 w-14 shrink-0" isThinking /><span className="pen">Drawing you something to play with</span></div>}
          {!isThinking && !!choices?.length && <Choices options={choices} onPick={onAsk} className="flex-col items-end" />}
        </div>
      </div>
      {!choices && !isThinking && messages.at(-1)?.role === 'model' && (
        <div className="mb-2 flex flex-wrap gap-x-5 px-1.5">
          {FOLLOW_UPS.map((prompt) => (
            <button key={prompt} onClick={() => onAsk(prompt)} className="py-1.5 text-left font-semibold text-genie transition-colors hover:text-foreground">{prompt}</button>
          ))}
        </div>
      )}
      <Composer text={text} onChange={setText} {...composer} />
    </>
  );
};
