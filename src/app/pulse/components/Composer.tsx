'use client';

import { useEffect, useRef } from 'react';
import { MicIcon, StopIcon, UpIcon } from '@/components/brand/icons';

interface ComposerProps {
  text: string;
  onChange: (text: string) => void;
  isThinking: boolean;
  live: 'off' | 'on' | 'paused';
  placeholder?: string;
  onAsk: (text: string) => void;
  onToggleLive?: () => void;
}

export const Composer = ({ text, onChange, isThinking, live, placeholder = 'Ask Genie anything', onAsk, onToggleLive }: ComposerProps) => {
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
    onChange('');
  };

  return (
    <form onSubmit={(event) => { event.preventDefault(); send(); }} className="askbox items-end gap-1">
      <label htmlFor="ask" className="sr-only">Ask Genie</label>
      <textarea
        id="ask"
        ref={inputRef}
        rows={1}
        value={text}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={(event) => {
          if (event.key !== 'Enter' || event.shiftKey) return;
          event.preventDefault();
          send();
        }}
        placeholder={live === 'on' ? 'Listening' : placeholder}
        className="min-h-11 min-w-0 flex-1 resize-none bg-transparent px-4 py-2.5 text-[1.1rem] leading-6 outline-none placeholder:text-[#55706c]"
      />
      {onToggleLive && <button
        type="button"
        onClick={onToggleLive}
        aria-label={live === 'off' ? 'Talk to Genie' : 'Stop talking'}
        className={`grid h-11 w-11 shrink-0 place-items-center rounded-full transition-colors ${live === 'off' ? 'hover:bg-accent' : 'bg-destructive text-white'}`}
      >
        {live === 'off' ? <MicIcon size={20} aria-hidden /> : <StopIcon size={15} fill="currentColor" aria-hidden />}
      </button>}
      <button type="submit" disabled={!canSend} aria-label="Send" className="grid h-11 w-12 shrink-0 place-items-center rounded-[22px_18px_24px_19px] bg-foreground text-white transition-colors hover:bg-genie disabled:bg-accent disabled:text-muted-foreground">
        <UpIcon size={20} strokeWidth={2.5} aria-hidden />
      </button>
    </form>
  );
};
