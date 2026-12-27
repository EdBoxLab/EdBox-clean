'use client';

import { useState } from 'react';
import { Markdown } from '@/components/Markdown';

export interface Question {
  question: string;
  options: string[];
  correctAnswer: number;
  explanation?: string;
}

export const Quiz = ({ questions }: { questions: Question[] }) => {
  const [round, setRound] = useState(questions);
  const [at, setAt] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [missed, setMissed] = useState<Question[]>([]);
  const question = round[at];

  const begin = (next: Question[]) => {
    setRound(next);
    setAt(0);
    setPicked(null);
    setMissed([]);
  };

  const pick = (index: number) => {
    if (picked !== null) return;
    setPicked(index);
    if (index !== question.correctAnswer) setMissed([...missed, question]);
  };

  if (!question) {
    const right = round.length - missed.length;
    return (
      <div className="grid min-h-80 place-items-center text-center">
        <div>
          <h2 className="text-[clamp(2.4rem,6vw,4.8rem)] leading-none">{right} out of {round.length}</h2>
          <p className="mt-3 text-lg">{missed.length ? 'The ones you missed are the ones worth doing again.' : 'Every single one. Try again in a few days.'}</p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            {missed.length > 0 && <button onClick={() => begin(missed)} className="btn btn-fill">{missed.length === 1 ? 'Try the one I missed' : `Try the ${missed.length} I missed`}</button>}
            <button onClick={() => begin(questions)} className="btn">Start over</button>
          </div>
        </div>
      </div>
    );
  }

  const isRight = picked === question.correctAnswer;
  return (
    <div key={at} className="mx-auto max-w-3xl animate-in fade-in slide-in-from-right-6 duration-500">
      <p className="text-muted-foreground">Question {at + 1} of {round.length}</p>
      <Markdown className="font-display mt-3 text-[clamp(1.6rem,3.6vw,2.7rem)] leading-[1.12] prose-p:my-0">{question.question}</Markdown>
      <div className="mt-7 grid gap-2.5">
        {question.options.map((option, index) => {
          const tone = picked === null ? 'bg-secondary hover:bg-accent'
            : index === question.correctAnswer ? 'bg-foreground text-white'
              : index === picked ? 'bg-[#f6d5cb]' : 'bg-secondary opacity-60';
          return (
            <button key={index} onClick={() => pick(index)} disabled={picked !== null} aria-pressed={picked === index} className={`min-h-14 rounded-[26px_20px_28px_22px] px-6 py-3 text-left text-lg font-medium transition-colors ${tone}`}>
              <Markdown className="prose-p:my-0 [&]:text-inherit [&_p]:text-inherit">{option}</Markdown>
            </button>
          );
        })}
      </div>
      <div role="status" className="mt-6 min-h-32">
        {picked !== null && (
          <div className="animate-in fade-in duration-500">
            <p className="pen">{isRight ? 'Yes, that’s it' : 'Not that one'}</p>
            {question.explanation && <Markdown className="mt-2 text-lg prose-p:my-0">{question.explanation}</Markdown>}
            <button autoFocus onClick={() => { setAt(at + 1); setPicked(null); }} className="btn btn-fill mt-5">{at + 1 === round.length ? 'See how I did' : 'Next question'}</button>
          </div>
        )}
      </div>
    </div>
  );
};
