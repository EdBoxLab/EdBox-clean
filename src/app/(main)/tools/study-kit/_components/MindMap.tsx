'use client';

import { useState } from 'react';
import styles from '../kit.module.css';

export interface Mind {
  central: string;
  branches: { topic: string; subtopics?: string[]; details?: string }[];
}

const PAINTS = ['#f08672', '#6fb1dd', '#86bf62', '#e9b949', '#a58fca', '#5aa57f', '#f2a65a'];

export const MindMap = ({ map }: { map: Mind }) => {
  const [open, setOpen] = useState<number | null>(null);
  const half = Math.ceil(map.branches.length / 2);
  const sides = [map.branches.slice(0, half), map.branches.slice(half)];

  const strand = (side: number, index: number) => {
    const y = (index + 0.5) / sides[side].length * 100;
    return side ? `M50 50C64 50 60 ${y} 72 ${y}` : `M50 50C36 50 40 ${y} 28 ${y}`;
  };

  return (
    <div className={styles.map}>
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" className={styles.strands} aria-hidden>
        {sides.flatMap((side, s) => side.map((_, i) => <path key={`${s}${i}`} d={strand(s, i)} stroke={PAINTS[(s * half + i) % PAINTS.length]} vectorEffect="non-scaling-stroke" style={{ animationDelay: `${(s * half + i) * 0.09}s` }} />))}
      </svg>
      <h2 className={styles.centre}>{map.central}</h2>
      {sides.map((side, s) => (
        <ul key={s} className={s ? styles.right : styles.left}>
          {side.map(({ topic, subtopics = [], details }, i) => {
            const index = s * half + i;
            const isOpen = open === index;
            return (
              <li key={index}>
                <button aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : index)} className={styles.branch} style={{ '--paint': PAINTS[index % PAINTS.length] } as React.CSSProperties}>
                  <span className="block text-xl font-semibold leading-tight">{topic}</span>
                  <span className="mt-1.5 block leading-snug">{subtopics.map((point) => <span key={point} className="block">{point}</span>)}</span>
                  {isOpen && details && <span className="mt-3 block leading-relaxed animate-in fade-in duration-500">{details}</span>}
                  {details && <span className="mt-2 block font-semibold text-genie">{isOpen ? 'Less' : 'Tell me more'}</span>}
                </button>
              </li>
            );
          })}
        </ul>
      ))}
    </div>
  );
};
