'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { DropField } from '@/components/brand/DropField';
import { Logo } from '@/components/brand/Logo';
import { runJob, SignedOut } from '@/lib/jobs';
import type { LessonProgress } from '@/lib/lessons/schema';

const PLANS = ['Finding the simplest way in', 'Planning the picture', 'Choosing the best example', 'Making it simpler still'];

const place = (width: number, height: number, portrait: boolean) => ({
  x: width / 2,
  y: height * 0.4,
  scale: portrait ? width * 0.27 : Math.min(width * 0.17, height * 0.34),
});

export const Growing = ({ topic }: { topic: string }) => {
  const router = useRouter();
  const [progress, setProgress] = useState<LessonProgress>({});
  const [plan, setPlan] = useState(0);
  const [failure, setFailure] = useState('');

  const start = useCallback(() => {
    setFailure('');
    setProgress({});
    setPlan(0);
    runJob<{ id: string }, LessonProgress>('/api/lessons', { topic }, setProgress)
      .then(({ id }) => router.replace(`/learn/${id}`))
      .catch((error: Error) => error instanceof SignedOut ? router.replace('/login') : setFailure(error.message));
  }, [topic, router]);

  useEffect(start, [start]);

  useEffect(() => {
    const timer = setInterval(() => setPlan((index) => Math.min(index + 1, PLANS.length - 1)), 14000);
    return () => clearInterval(timer);
  }, []);

  const { title, headings = [], marks = 0 } = progress;
  const news = marks ? 'Now I’m drawing it' : title ? 'Writing it down' : PLANS[plan];

  return (
    <div className="relative h-full">
      <DropField text={topic} place={place} />
      <div className="absolute left-[clamp(16px,4vw,48px)] top-5"><Logo href="/dashboard" /></div>
      <div className="absolute inset-x-0 bottom-[max(6%,24px)] mx-auto max-w-xl px-6 text-center">
        <h1 className="sr-only">Making your lesson on {topic}</h1>
        {failure ? (
          <div role="alert">
            <p className="text-lg">{failure}</p>
            <div className="mt-5 flex flex-wrap justify-center gap-3">
              <button onClick={start} className="btn btn-fill">Try again</button>
              <Link href="/dashboard" className="btn">Back to my island</Link>
            </div>
          </div>
        ) : (
          <div>
            <div role="status" key={news} className="pen animate-in fade-in duration-700">{news}</div>
            <ol className="mt-3 min-h-[8.5rem]">
              {headings.map((heading) => <li key={heading} className="font-display text-xl leading-snug animate-in fade-in slide-in-from-bottom-2 duration-700">{heading}</li>)}
              {!headings.length && <li className="text-muted-foreground">Genie is writing and drawing this just for you. It can take a minute or two, and it’s saved even if you leave.</li>}
            </ol>
          </div>
        )}
      </div>
    </div>
  );
};
