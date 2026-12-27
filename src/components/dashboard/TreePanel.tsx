'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { daysUntended, THIRST_DAYS, type SubjectTree } from '@/hooks/useLessons';
import type { Lesson, LessonContent, LessonSummary } from '@/lib/lessons/schema';

interface TreePanelProps {
  tree: SubjectTree;
  onBack: () => void;
  onWater: (lesson: LessonSummary) => Promise<boolean>;
}

const describeAge = (days: number) => days < 1 ? 'Today' : days === 1 ? 'Yesterday' : `${days} days ago`;

const Review = ({ lesson, subject, onWater }: { lesson: LessonSummary; subject: string; onWater: TreePanelProps['onWater'] }) => {
  const [quiz, setQuiz] = useState<LessonContent['quiz'] | null>(null);
  const [picked, setPicked] = useState<number | null>(null);
  const [failed, setFailed] = useState(false);
  const replyRef = useRef<HTMLParagraphElement>(null);
  const choice = picked === null ? null : quiz?.options[picked];

  useEffect(() => {
    if (picked !== null) replyRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [picked]);

  useEffect(() => {
    let isCurrent = true;
    fetch(`/api/lessons/${lesson.id}`)
      .then(async (response) => {
        if (!response.ok) throw new Error();
        const { lesson: found } = await response.json() as { lesson: Lesson };
        if (isCurrent) setQuiz(found.content.quiz);
      })
      .catch(() => isCurrent && setFailed(true));
    return () => { isCurrent = false; };
  }, [lesson.id]);

  const pick = async (index: number) => {
    setPicked(index);
    setFailed(false);
    if (quiz?.options[index].correct && !await onWater(lesson)) {
      setPicked(null);
      setFailed(true);
    }
  };

  return (
    <>
      <h1 className="text-[clamp(2rem,3.8vw,3.3rem)] leading-[1.05]">{subject} is a little thirsty.</h1>
      <p className="mt-3">You learned “{lesson.title}” {daysUntended(lesson)} days ago, so it’s fading. That’s normal. Remembering it now is what makes it stick.</p>
      {quiz && (
        <>
          <p className="mt-4 font-semibold">{quiz.question}</p>
          <div className="mt-3 grid gap-2">
            {quiz.options.map((option, index) => (
              <button key={option.text} onClick={() => pick(index)} disabled={choice?.correct} aria-pressed={picked === index} className="btn justify-start text-left aria-pressed:bg-accent disabled:opacity-100">{option.text}</button>
            ))}
          </div>
        </>
      )}
      <p ref={replyRef} role="status" className="mt-4 scroll-mb-24 text-lg leading-snug">{failed ? 'That didn’t work. Check your connection and try again.' : choice?.reply ?? (quiz ? '' : 'Finding your question')}</p>
      {choice && !choice.correct && <Link href={`/learn/${lesson.id}`} className="mt-3 inline-block py-1 font-semibold underline underline-offset-4">See the lesson again</Link>}
    </>
  );
};

export const TreePanel = ({ tree, onBack, onWater }: TreePanelProps) => {
  const [review] = useState(tree.thirsty);
  const [isDone, setIsDone] = useState(false);

  return (
    <section>
      <button onClick={onBack} className="mb-3 flex h-11 items-center gap-2 font-semibold hover:text-genie"><ArrowLeft size={19} aria-hidden /> Back to the island</button>
      {review && (
        <Review
          lesson={review}
          subject={tree.subject}
          onWater={async (lesson) => {
            const saved = await onWater(lesson);
            setIsDone(saved);
            return saved;
          }}
        />
      )}
      {(!review || isDone) && (
        <>
          {!review && <h1 className="text-[clamp(2.2rem,4.2vw,3.8rem)] leading-none">{tree.subject}</h1>}
          <ul className="mt-5">
            {tree.lessons.map((lesson) => (
              <li key={lesson.id} className="border-b-[1.5px] border-foreground/20">
                <Link href={`/learn/${lesson.id}`} className="flex items-baseline justify-between gap-4 py-3 hover:text-genie">
                  <span className="font-semibold">{lesson.title}</span>
                  <span className="shrink-0 text-[15px] text-muted-foreground">{daysUntended(lesson) >= THIRST_DAYS ? 'Thirsty' : describeAge(daysUntended(lesson))}</span>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
};
