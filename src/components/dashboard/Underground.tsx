'use client';

import { useEffect, useRef } from 'react';
import type { StudyKitSummary } from '@/hooks/useDashboardData';
import { createRoots, ROOTS } from '@/lib/art/roots';
import { KitShelf } from './KitShelf';
import { WeekSeeds } from './WeekSeeds';
import styles from './underground.module.css';

interface UndergroundProps {
  kits: StudyKitSummary[];
  status: 'loading' | 'ready' | 'error';
  onDelete: (id: string) => Promise<boolean>;
}

const roots = createRoots();

export const Underground = ({ kits, status, onDelete }: UndergroundProps) => {
  const sectionRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      const { top } = section.getBoundingClientRect();
      section.style.setProperty('--grow', Math.max(0, Math.min(1, (innerHeight - top) / (innerHeight * 1.15))).toFixed(3));
    };
    const onScroll = () => { frame ||= requestAnimationFrame(update); };
    update();
    addEventListener('scroll', onScroll, { passive: true });
    addEventListener('resize', onScroll);
    return () => {
      cancelAnimationFrame(frame);
      removeEventListener('scroll', onScroll);
      removeEventListener('resize', onScroll);
    };
  }, []);

  return (
    <section ref={sectionRef} className={styles.ground}>
      <svg viewBox="0 0 1440 120" preserveAspectRatio="none" className={`${styles.turf} ${styles.soil}`} aria-hidden>
        <path d="M0 60C100 42 180 78 290 58S500 62 600 72S780 50 900 62S1100 86 1210 66S1370 76 1440 54V122H0Z" fill="#e9c4ae" />
      </svg>
      <svg viewBox="0 0 1440 120" preserveAspectRatio="none" className={styles.turf} aria-hidden>
        <path d="M0 40C90 16 170 52 270 34S470 8 590 32S800 60 910 34S1130 10 1240 36S1390 50 1440 28V62C1370 84 1300 58 1210 74S1010 96 900 70S700 58 600 80S380 88 290 66S90 90 0 68Z" fill="#a9cb8b" />
        <path d="M0 58C100 40 180 76 290 56S500 60 600 70S780 48 900 60S1100 84 1210 64S1370 74 1440 52V62C1370 84 1300 58 1210 74S1010 96 900 70S700 58 600 80S380 88 290 66S90 90 0 68Z" fill="#5a9f76" opacity="0.55" />
      </svg>
      <svg viewBox={`0 0 ${ROOTS.width} ${ROOTS.height}`} preserveAspectRatio="xMidYMin slice" className={styles.roots} aria-hidden>
        {roots.map(({ path, width, from }, index) => <path key={index} d={path} pathLength={1} strokeWidth={width} style={{ '--from': from } as React.CSSProperties} />)}
      </svg>
      <div className={styles.inside}>
        <div className="grid items-end gap-x-16 gap-y-10 lg:grid-cols-[1.2fr_1fr]">
          <div>
            <h2 className="text-[clamp(2.3rem,5.4vw,4.6rem)] leading-none">What feeds your island</h2>
            <p className="mt-4 max-w-md text-lg">{kits.length ? 'Your notes, turned into things you can practise with.' : 'Bring your class notes down here and they turn into flashcards, quizzes and a summary.'}</p>
          </div>
          <WeekSeeds />
        </div>
        <div className="mt-14"><KitShelf kits={kits} status={status} limit={9} newHref="/tools/study-kit" onDelete={onDelete} /></div>
      </div>
    </section>
  );
};
