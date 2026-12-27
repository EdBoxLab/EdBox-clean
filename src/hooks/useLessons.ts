import { useCallback, useEffect, useState } from 'react';
import type { LessonSummary } from '@/lib/lessons/schema';

export interface SubjectTree {
  subject: string;
  lessons: LessonSummary[];
  thirsty: LessonSummary | null;
}

const DAY = 86400000;
export const THIRST_DAYS = 7;

export const daysSince = (date: string) => Math.floor((Date.now() - new Date(date).getTime()) / DAY);

const lastTended = ({ reviewed_at, finished_at, created_at }: LessonSummary) => reviewed_at ?? finished_at ?? created_at;

export const daysUntended = (lesson: LessonSummary) => daysSince(lastTended(lesson));

const groupBySubject = (lessons: LessonSummary[]): SubjectTree[] => {
  const finished = lessons
    .filter(({ finished_at }) => finished_at)
    .sort((a, b) => a.finished_at!.localeCompare(b.finished_at!));
  const trees = new Map<string, LessonSummary[]>();
  finished.forEach((lesson) => {
    const key = lesson.subject.toLowerCase();
    trees.set(key, [...(trees.get(key) ?? []), lesson]);
  });
  return [...trees.values()].map((group) => {
    const [oldest] = [...group].sort((a, b) => lastTended(a).localeCompare(lastTended(b)));
    return { subject: group[0].subject, lessons: [...group].reverse(), thirsty: daysUntended(oldest) >= THIRST_DAYS ? oldest : null };
  });
};

export const useLessons = () => {
  const [lessons, setLessons] = useState<LessonSummary[]>([]);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');

  useEffect(() => {
    let isCurrent = true;
    fetch('/api/lessons')
      .then(async (response) => {
        if (!response.ok) throw new Error('Could not load lessons');
        const { lessons: found } = await response.json();
        if (!isCurrent) return;
        setLessons(found);
        setStatus('ready');
      })
      .catch(() => isCurrent && setStatus('error'));
    return () => { isCurrent = false; };
  }, []);

  const markReviewed = useCallback(async (id: string) => {
    const response = await fetch(`/api/lessons/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ reviewed: true }),
    }).catch(() => null);
    if (!response?.ok) return false;
    setLessons((list) => list.map((lesson) => lesson.id === id ? { ...lesson, reviewed_at: new Date().toISOString() } : lesson));
    return true;
  }, []);

  return { trees: groupBySubject(lessons), unfinished: lessons.filter(({ finished_at }) => !finished_at), status, markReviewed };
};
