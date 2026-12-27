'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Genie } from '@/components/brand/Genie';
import { runJob } from '@/lib/jobs';
import { useSubscription } from '@/lib/hooks/useSubscription';

export type MoreKind = 'flashcards' | 'quizzes' | 'notes';

const ASKS: Record<MoreKind, string> = { flashcards: 'Make 10 more cards', quizzes: 'Make 10 more questions', notes: 'Add notes on something else' };
const AD_SECONDS = 5;

export const MakeMore = ({ kitId, kind, onDone }: { kitId: string; kind: MoreKind; onDone: () => Promise<void> }) => {
  const { isPremium, loading } = useSubscription();
  const [stage, setStage] = useState<'idle' | 'wishing' | 'ad' | 'making'>('idle');
  const [wish, setWish] = useState('');
  const [wait, setWait] = useState(AD_SECONDS);
  const [note, setNote] = useState('');

  useEffect(() => {
    if (stage !== 'ad' || !wait) return;
    const timer = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(timer);
  }, [stage, wait]);

  const make = async () => {
    setStage('making');
    setNote('');
    try {
      const { added } = await runJob<{ added: number }>('/api/study-kit/generate-more', { studyKitId: kitId, contentType: kind, notesSpecification: wish, isAdReward: !isPremium });
      await onDone();
      setNote(kind === 'notes' ? 'Added to the end of your notes.' : `${added} more added.`);
      setWish('');
    } catch (error) {
      setNote((error as Error).message || 'Sign in again to carry on.');
    }
    setStage('idle');
  };

  const go = () => {
    if (isPremium) return make();
    setWait(AD_SECONDS);
    setStage('ad');
  };

  if (loading) return null;
  return (
    <div className="mx-auto mt-16 flex max-w-xl flex-col items-center gap-4 text-center">
      {stage === 'idle' && (
        <>
          <button onClick={() => kind === 'notes' ? setStage('wishing') : go()} className="btn">{ASKS[kind]}</button>
          {note && <p role="status" className="font-medium">{note}</p>}
        </>
      )}
      {stage === 'wishing' && (
        <form onSubmit={(event) => { event.preventDefault(); if (wish.trim()) go(); }} className="w-full">
          <textarea autoFocus value={wish} onChange={(event) => setWish(event.target.value)} maxLength={2000} rows={3} aria-label="What would you like notes on?" placeholder="What would you like notes on?" className="w-full resize-none rounded-[28px_22px_30px_24px] p-5 text-lg outline-none focus:bg-accent" />
          <div className="mt-3 flex justify-center gap-3">
            <button type="button" onClick={() => setStage('idle')} className="btn">Cancel</button>
            <button disabled={!wish.trim()} className="btn btn-fill">Write them</button>
          </div>
        </form>
      )}
      {stage === 'ad' && (
        <div className="w-full rounded-[34px_28px_36px_30px] bg-secondary p-7">
          <p className="text-xl font-semibold">Premium makes as many as you like, with no waiting.</p>
          <div className="mt-5 flex flex-wrap justify-center gap-3">
            <Link href="/pricing" className="btn">See Premium</Link>
            <button onClick={make} disabled={wait > 0} className="btn btn-fill min-w-48">{wait ? `Ready in ${wait}` : ASKS[kind]}</button>
          </div>
        </div>
      )}
      {stage === 'making' && <div role="status" className="flex items-end gap-3"><Genie className="h-16 w-16" isThinking /><span className="pen">Making some more</span></div>}
    </div>
  );
};
