'use client';

import { useEffect, useState } from 'react';
import { Markdown } from '@/components/Markdown';
import styles from '../kit.module.css';

export interface Card {
  front: string;
  back: string;
  hint?: string;
}

export const Deck = ({ cards }: { cards: Card[] }) => {
  const [order, setOrder] = useState(() => cards.map((_, index) => index));
  const [known, setKnown] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const card = cards[order[0]];

  const next = (isKnown: boolean) => {
    setIsFlipped(false);
    setShowHint(false);
    if (isKnown) setKnown(known + 1);
    setOrder(([first, ...rest]) => isKnown ? rest : [...rest, first]);
  };

  const restart = () => {
    setOrder(cards.map((_, index) => index));
    setKnown(0);
  };

  useEffect(() => {
    if (!card) return;
    const onKey = (event: KeyboardEvent) => {
      if ((event.target as HTMLElement).closest('input, textarea, button, dialog')) return;
      if (event.key === ' ') { event.preventDefault(); setIsFlipped((flipped) => !flipped); }
      if (isFlipped && event.key === 'ArrowRight') next(true);
      if (isFlipped && event.key === 'ArrowLeft') next(false);
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  });

  if (!card) {
    return (
      <div className="grid min-h-80 place-items-center text-center">
        <div>
          <h2 className="text-[clamp(2.2rem,5vw,4rem)] leading-none">You know all {cards.length}.</h2>
          <p className="mt-3 text-lg">Come back in a few days and see how many stuck.</p>
          <button onClick={restart} className="btn btn-fill mt-6">Go again</button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl">
      <div className={styles.deck}>
        {order.length > 2 && <span className={styles.under} />}
        {order.length > 1 && <span className={`${styles.under} ${styles.second}`} />}
        <button key={`${order[0]}-${order.length}`} onClick={() => setIsFlipped(!isFlipped)} aria-label={isFlipped ? 'Show the question' : 'Show the answer'} className={`${styles.card} ${isFlipped ? styles.flipped : ''}`}>
          <span className={styles.face} aria-hidden={isFlipped}><Markdown className="text-[clamp(1.5rem,3.4vw,2.3rem)] font-semibold leading-tight">{card.front}</Markdown></span>
          <span className={`${styles.face} ${styles.back}`} aria-hidden={!isFlipped}><Markdown className="text-[clamp(1.15rem,2.3vw,1.5rem)] leading-snug">{card.back}</Markdown></span>
        </button>
      </div>
      <div className="mt-7 flex min-h-14 flex-wrap items-center justify-center gap-3">
        {isFlipped ? (
          <>
            <button onClick={() => next(false)} className="btn min-w-36">Not yet</button>
            <button onClick={() => next(true)} className="btn btn-fill min-w-36">I knew it</button>
          </>
        ) : showHint ? <span className="pen text-center">{card.hint}</span> : (
          <>
            <button onClick={() => setIsFlipped(true)} className="btn btn-fill min-w-36">Turn it over</button>
            {card.hint && <button onClick={() => setShowHint(true)} className="btn">Give me a hint</button>}
          </>
        )}
      </div>
      <p role="status" className="mt-4 text-center text-muted-foreground">{known} of {cards.length} known</p>
    </div>
  );
};
