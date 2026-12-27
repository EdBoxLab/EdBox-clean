'use client';

import { useEffect } from 'react';
import { useStreakXP } from '@/lib/hooks/useStreakXP';

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

const Seed = ({ isGrown, isToday, index }: { isGrown: boolean; isToday: boolean; index: number }) => (
  <svg viewBox="0 0 60 84" className="h-[clamp(4rem,7vw,5.6rem)] overflow-visible" aria-hidden>
    {isGrown ? (
      <g className="origin-bottom animate-in zoom-in-50 duration-700" style={{ animationDelay: `${index * 80}ms`, animationFillMode: 'both' }}>
        <path d="M31 36C18 38 8 30 6 18C20 16 30 24 31 36Z" fill="#8cc25d" opacity="0.9" transform="translate(-2 2)" />
        <path d="M31 30C33 16 43 8 56 8C56 22 46 31 31 30Z" fill="#2f7f73" opacity="0.8" transform="translate(2 1)" />
        <path d="M30 68C29 54 32 42 31 30M31 36C18 38 8 30 6 18C20 16 30 24 31 36ZM31 30C33 16 43 8 56 8C56 22 46 31 31 30Z" fill="none" stroke="#123f3b" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
      </g>
    ) : null}
    <ellipse cx="30" cy="70" rx="13" ry="9.5" fill={isGrown || isToday ? '#8a4b2d' : '#c79a80'} opacity={isGrown || isToday ? 0.95 : 0.6} transform="rotate(-14 30 70)" />
    {isToday && !isGrown && <ellipse cx="26" cy="66" rx="4" ry="2.4" fill="#fff" opacity="0.55" transform="rotate(-20 26 66)" />}
  </svg>
);

export const WeekSeeds = () => {
  const { streak, xp, loading, checkIn, fetchStreakXP } = useStreakXP();
  const today = new Date().getDay();

  useEffect(() => {
    checkIn().then(fetchStreakXP);
  }, [checkIn, fetchStreakXP]);

  return (
    <section aria-label="Your week" className={`transition-opacity ${loading ? 'opacity-40' : ''}`}>
      <ol className="flex justify-between gap-1">
        {DAYS.map((day, index) => {
          const isGrown = !!streak.history?.[index];
          return (
            <li key={day} aria-label={`${day}${isGrown ? ', studied' : ''}`} className="flex flex-col items-center">
              <Seed isGrown={isGrown} isToday={index === today} index={index} />
              <span className={index === today ? 'font-bold' : 'opacity-70'}>{day.slice(0, 1)}</span>
            </li>
          );
        })}
      </ol>
      <p className="mt-4 text-lg"><span className="font-semibold">{streak.current === 1 ? '1 day' : `${streak.current} days`} in a row.</span> Level {xp.level}, {xp.total} XP.</p>
    </section>
  );
};
