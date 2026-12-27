'use client';

import { useEffect, useRef, useState } from 'react';
import { ArrowUp, Mic, Sparkles, Square } from 'lucide-react';
import { Markdown } from '@/components/Markdown';
import type { ChatMessage } from '../types';

interface ConversationProps {
  messages: ChatMessage[];
  isThinking: boolean;
  live: 'off' | 'on' | 'paused';
  hasBoard: boolean;
  onAsk: (text: string) => void;
  onToggleLive: () => void;
}

const STARTERS = [
  ['Explain something', 'Explain photosynthesis like I’m new to it'],
  ['Work through a problem', 'Help me solve 2x² + 5x − 3 = 0, one step at a time'],
  ['Test me', 'Quiz me on the causes of World War I'],
  ['Learn to code', 'Teach me how loops work in Python'],
];

const FOLLOW_UPS = ['Explain it more simply', 'Show me an example', 'Quiz me on this'];

const Thinking = () => {
  const [isSlow, setIsSlow] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setIsSlow(true), 6000);
    return () => clearTimeout(timer);
  }, []);

  return (
    <p role="status" className="flex items-center gap-2.5 text-muted-foreground">
      <Sparkles size={18} className="animate-pulse text-genie" aria-hidden />
      {isSlow ? 'Preparing your lesson...' : 'Thinking...'}
    </p>
  );
};

const Message = ({ role, text }: ChatMessage) => {
  if (role === 'user') {
    return <p className="ml-auto w-fit max-w-[85%] whitespace-pre-wrap break-words rounded-2xl bg-primary-soft px-4 py-2.5">{text}</p>;
  }
  if (role === 'system') return <p role="alert" className="text-[15px] text-muted-foreground">{text}</p>;
  return (
    <div className="flex gap-3">
      <Sparkles size={18} className="mt-1 shrink-0 text-genie" aria-label="Genie" />
      <Markdown className="min-w-0 flex-1 prose-p:my-0 prose-p:leading-relaxed [&_p+p]:mt-3">{text}</Markdown>
    </div>
  );
};

const Composer = ({ isThinking, live, onAsk, onToggleLive }: Omit<ConversationProps, 'messages' | 'hasBoard'>) => {
  const [text, setText] = useState('');
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const canSend = !!text.trim() && !isThinking;

  useEffect(() => {
    const input = inputRef.current;
    if (!input) return;
    input.style.height = 'auto';
    input.style.height = `${Math.min(input.scrollHeight, 160)}px`;
  }, [text]);

  const send = () => {
    if (!canSend) return;
    onAsk(text);
    setText('');
  };

  return (
    <form
      onSubmit={(event) => { event.preventDefault(); send(); }}
      className="flex items-end gap-1 rounded-2xl border border-input bg-card p-1.5 transition-shadow focus-within:border-genie focus-within:ring-4 focus-within:ring-genie/10"
    >
      <label htmlFor="ask" className="sr-only">Ask Genie</label>
      <textarea
        id="ask"
        ref={inputRef}
        rows={1}
        value={text}
        onChange={(event) => setText(event.target.value)}
        onKeyDown={(event) => {
          if (event.key !== 'Enter' || event.shiftKey) return;
          event.preventDefault();
          send();
        }}
        placeholder={live === 'on' ? 'Listening...' : 'Ask Genie anything'}
        className="min-h-11 min-w-0 flex-1 resize-none bg-transparent px-3 py-2.5 text-base leading-6 outline-none placeholder:text-muted-foreground"
      />
      <button
        type="button"
        onClick={onToggleLive}
        aria-label={live === 'off' ? 'Talk to Genie' : 'Stop talking'}
        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl transition-colors ${live === 'off' ? 'text-muted-foreground hover:bg-muted hover:text-foreground' : 'bg-destructive text-white'}`}
      >
        {live === 'off' ? <Mic size={20} aria-hidden /> : <Square size={16} fill="currentColor" aria-hidden />}
      </button>
      <button
        type="submit"
        disabled={!canSend}
        aria-label="Send"
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-genie text-white transition-colors hover:bg-genie/90 disabled:bg-muted disabled:text-muted-foreground"
      >
        <ArrowUp size={20} strokeWidth={2.5} aria-hidden />
      </button>
    </form>
  );
};

export const Conversation = ({ messages, hasBoard, ...composer }: ConversationProps) => {
  const { isThinking, onAsk } = composer;
  const listRef = useRef<HTMLDivElement>(null);
  const isEmpty = !messages.length && !isThinking;

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages, isThinking]);

  if (isEmpty && !hasBoard) {
    return (
      <div className="h-full overflow-y-auto">
        <div className="mx-auto flex min-h-full max-w-2xl flex-col justify-center px-4 py-10">
          <h1 className="text-balance text-3xl font-semibold tracking-tight sm:text-4xl">What should we figure out?</h1>
          <p className="mt-3 text-lg text-muted-foreground">Ask a question and Genie will teach it to you, step by step.</p>
          <div className="mt-8"><Composer {...composer} /></div>
          <ul className="mt-6 grid gap-x-6 sm:grid-cols-2">
            {STARTERS.map(([label, prompt]) => (
              <li key={label}>
                <button onClick={() => onAsk(prompt)} className="w-full rounded-xl px-3 py-3 text-left transition-colors hover:bg-genie-soft">
                  <span className="block font-semibold">{label}</span>
                  <span className="mt-0.5 block text-[15px] text-muted-foreground">{prompt}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col">
      <div ref={listRef} className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto max-w-2xl space-y-6 px-4 py-6">
          {messages.map((message) => <Message key={message.id} {...message} />)}
          {isThinking && <Thinking />}
        </div>
      </div>
      <div className="mx-auto w-full max-w-2xl px-4 pb-4 pt-2">
        {!isThinking && messages.at(-1)?.role === 'model' && (
          <div className="mb-2 flex gap-2 overflow-x-auto pb-1 no-scrollbar">
            {FOLLOW_UPS.map((prompt) => (
              <button key={prompt} onClick={() => onAsk(prompt)} className="h-10 shrink-0 rounded-xl border border-border bg-card px-3.5 text-sm font-medium transition-colors hover:border-genie hover:text-genie">
                {prompt}
              </button>
            ))}
          </div>
        )}
        <Composer {...composer} />
      </div>
    </div>
  );
};
