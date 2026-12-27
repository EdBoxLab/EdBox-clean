'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { CloseIcon } from '@/components/brand/icons';
import { Genie } from '@/components/brand/Genie';
import { Markdown } from '@/components/Markdown';

interface GenieSidePanelProps {
  isOpen: boolean;
  onClose: () => void;
  contextText: string;
}

const Explanation = ({ text, onClose }: { text: string; onClose: () => void }) => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [answer, setAnswer] = useState('');
  const [error, setError] = useState('');

  const explain = useCallback(async () => {
    setError('');
    const result = await fetch('/api/study-kit/explain', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text }) })
      .then((response) => response.json())
      .catch(() => ({ error: 'You seem to be offline. Try again when you’re back.' }));
    if (result.answer) setAnswer(result.answer);
    else setError(result.error ?? 'Genie couldn’t explain that. Try again.');
  }, [text]);

  useEffect(() => {
    dialogRef.current?.showModal();
    explain();
  }, [explain]);

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      onClick={(event) => event.target === dialogRef.current && onClose()}
      aria-label="Genie explains"
      className="m-0 ml-auto h-dvh max-h-none w-full max-w-md bg-white p-6 text-foreground backdrop:bg-[#123f3b]/30 open:animate-in open:slide-in-from-right-24 open:fade-in sm:rounded-l-[32px]"
    >
      <button onClick={onClose} aria-label="Close" className="absolute right-5 top-5 grid h-11 w-11 place-items-center rounded-full bg-secondary hover:bg-accent"><CloseIcon size={20} aria-hidden /></button>
      <Genie className="h-16 w-16" isThinking={!answer && !error} />
      <p className="mt-5 line-clamp-4 rounded-[22px_18px_24px_19px] bg-secondary px-4 py-3 font-medium">{text}</p>
      <div role="status" className="mt-5 text-lg">
        {answer ? <Markdown>{answer}</Markdown> : error ? <><p>{error}</p><button onClick={explain} className="btn btn-fill mt-4">Try again</button></> : <span className="pen">Hmm, let me think</span>}
      </div>
    </dialog>
  );
};

export const GenieSidePanel = ({ isOpen, onClose, contextText }: GenieSidePanelProps) =>
  isOpen && contextText ? <Explanation key={contextText} text={contextText} onClose={onClose} /> : null;
