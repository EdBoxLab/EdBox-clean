'use client';

import { useEffect } from 'react';
import { Check } from 'lucide-react';
import { useStreakXP } from '@/lib/hooks/useStreakXP';

const DAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export const WeekStreak = () => {
  const { streak, xp, loading, checkIn, fetchStreakXP } = useStreakXP();
  const today = new Date().getDay();

  useEffect(() => {
    checkIn().then(fetchStreakXP);
  }, [checkIn, fetchStreakXP]);

  return (
    <section aria-label="Your week" className={`rounded-2xl border border-border bg-card p-5 transition-opacity ${loading ? 'opacity-50' : ''}`}>
      <div className="flex items-baseline justify-between gap-4">
        <p className="text-lg font-semibold">{streak.current === 1 ? '1 day' : `${streak.current} days`} in a row</p>
        <p className="text-sm tabular-nums text-muted-foreground">Level {xp.level}, {xp.total} XP</p>
      </div>
      <ol className="mt-4 grid grid-cols-7">
        {DAYS.map((day, index) => {
          const isDone = !!streak.history?.[index];
          return (
            <li key={DAY_NAMES[index]} aria-label={`${DAY_NAMES[index]}${isDone ? ', studied' : ''}`} className="flex flex-col items-center gap-2">
              <span className={`flex h-9 w-9 items-center justify-center rounded-full ${isDone
                ? 'bg-primary text-primary-foreground'
                : index === today ? 'border-2 border-primary' : 'bg-muted'}`}
              >
                {isDone && <Check size={18} strokeWidth={3} aria-hidden />}
              </span>
              <span className={`text-xs ${index === today ? 'font-semibold' : 'text-muted-foreground'}`}>{day}</span>
            </li>
          );
        })}
      </ol>
    </section>
  );
};
