'use client';

import { useCallback, useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import type { Lesson, Way } from '@/lib/lessons/schema';
import { AskGenie } from './AskGenie';
import { Illustration } from './Illustration';
import styles from './lesson.module.css';

const DynamicWidget = dynamic(() => import('@/app/pulse/components/Widgets/DynamicWidget').then((file) => file.DynamicWidget), { ssr: false });

const WAYS: [Way, string][] = [['show', 'Show me'], ['tell', 'Tell me'], ['try', 'Let me try']];
const link = 'py-2 font-semibold underline decoration-1 underline-offset-[5px] hover:text-genie';

const save = (id: string, changes: Record<string, unknown>) => fetch(`/api/lessons/${id}`, {
  method: 'PATCH',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(changes),
  keepalive: true,
}).then((response) => response.ok).catch(() => false);

export const LessonView = ({ id }: { id: string }) => {
  const router = useRouter();
  const [lesson, setLesson] = useState<Lesson | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'missing' | 'offline'>('loading');
  const [step, setStep] = useState(0);
  const [way, setWay] = useState<Way>('show');
  const [isSimple, setIsSimple] = useState(false);
  const [simplified, setSimplified] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [isPlanting, setIsPlanting] = useState(false);
  const [plantFailed, setPlantFailed] = useState(false);
  const [play, setPlay] = useState<{ code?: string; error?: string; isLoading?: boolean }>({});

  useEffect(() => {
    let isCurrent = true;
    fetch(`/api/lessons/${id}`)
      .then(async (response) => {
        if (response.status === 401) return router.replace('/login');
        if (!isCurrent) return;
        if (!response.ok) return setStatus('missing');
        const { lesson: found } = await response.json() as { lesson: Lesson };
        setLesson(found);
        setStep(found.finished_at ? 0 : Math.min(found.step, found.content.steps.length));
        setWay(found.way === 'try' ? 'show' : found.way);
        setPlay({ code: found.content.play });
        setStatus('ready');
      })
      .catch(() => isCurrent && setStatus('offline'));
    return () => { isCurrent = false; };
  }, [id, router]);

  const goTo = useCallback((next: number) => {
    setStep(next);
    setIsSimple(false);
    save(id, { step: next });
  }, [id]);

  const last = lesson?.content.steps.length ?? 0;

  useEffect(() => {
    if (way !== 'show' || !last) return;
    const onKey = ({ key, target }: KeyboardEvent) => {
      if (target instanceof HTMLInputElement) return;
      if (key === 'ArrowRight' && step < last) goTo(step + 1);
      if (key === 'ArrowLeft' && step > 0) goTo(step - 1);
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [way, step, last, goTo]);

  if (status !== 'ready' || !lesson) {
    return (
      <div className="grid h-full place-items-center px-6 text-center">
        {status === 'loading' ? <div role="status" className="pen">Opening your lesson</div> : (
          <div>
            <h1 className="text-4xl">{status === 'missing' ? 'We can’t find that lesson' : 'You seem to be offline'}</h1>
            <Link href="/dashboard" className="btn btn-fill mt-6">Back to my island</Link>
          </div>
        )}
      </div>
    );
  }

  const { content, title } = lesson;
  const { quiz, story } = content;
  const isQuiz = step >= last;
  const choice = picked === null ? null : quiz.options[picked];
  const progress = way === 'tell' || isQuiz ? 1 : (step + 1) / last;

  const build = async (again = false) => {
    setPlay({ isLoading: true });
    const result = await fetch(`/api/lessons/${id}/play`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ again }),
    }).then((response) => response.json()).catch(() => ({ error: 'You seem to be offline. Try again when you’re back.' }));
    setPlay(result);
  };

  const choose = (next: Way) => {
    setWay(next);
    save(id, { way: next });
    if (next === 'try' && !play.code && !play.isLoading) build();
  };

  const simplify = () => {
    if (!isSimple) {
      setSimplified(simplified + 1);
      save(id, { simplified: simplified + 1 });
    }
    setIsSimple(!isSimple);
  };

  const plant = async () => {
    setIsPlanting(true);
    setPlantFailed(false);
    if (await save(id, { finished: true })) return router.push(lesson.finished_at ? '/dashboard' : '/dashboard?grew=1');
    setPlantFailed(true);
    setIsPlanting(false);
  };

  return (
    <div className="flex h-full flex-col">
      <header className="z-10 flex shrink-0 items-center justify-between gap-3 px-[clamp(12px,3.4vw,44px)] py-3 sm:py-5">
        <Link href="/dashboard" className="flex h-11 items-center gap-2 font-semibold hover:text-genie">
          <ArrowLeft size={20} aria-hidden /> <span className="max-sm:sr-only">My island</span>
        </Link>
        <div role="group" aria-label="How do you want to learn this?" className="flex rounded-[28px_23px_30px_25px] border-2 border-foreground bg-white p-1">
          {WAYS.map(([value, label]) => (
            <button
              key={value}
              onClick={() => choose(value)}
              aria-pressed={way === value}
              className="h-10 whitespace-nowrap rounded-[22px_18px_24px_19px] px-3 font-semibold transition-colors hover:bg-accent aria-pressed:bg-foreground aria-pressed:text-white max-[380px]:text-[15px] sm:px-5"
            >
              {label}
            </button>
          ))}
        </div>
      </header>

      <main className={`${styles.lesson} ${way === 'try' ? styles.trying : way === 'show' && isQuiz ? styles.quizzing : ''}`}>
        <div className={styles.picture}>
          <div className={way === 'try' ? 'hidden' : 'h-full'}>
            <Illustration content={content} progress={progress} alt={`A drawing about ${title}`} />
          </div>
          {way === 'try' && (
            <div className="h-full">
              {play.code && <DynamicWidget code={play.code} />}
              {play.isLoading && <div role="status" className="grid h-full place-items-center px-6 text-center"><div><div className="pen">Building you something to play with</div><p className="mt-2 text-muted-foreground">About a minute, only the first time.</p></div></div>}
              {play.error && <div role="alert" className="grid h-full place-items-center px-6 text-center"><div><p>{play.error}</p><button onClick={() => build()} className="btn btn-fill mt-4">Try again</button></div></div>}
            </div>
          )}
        </div>

        <div className={styles.words}>
          <div className={styles.page} key={`${way}-${step}`}>
            {way === 'show' && !isQuiz && (
              <section aria-live="polite">
                <h1 className={styles.heading}>{content.steps[step].heading}</h1>
                <p className={styles.body}>{isSimple ? content.steps[step].simpler : content.steps[step].body}</p>
                <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2">
                  <button onClick={() => goTo(step + 1)} className="btn btn-fill">Keep going</button>
                  <button onClick={simplify} className={link}>{isSimple ? 'Say it properly' : 'Say it simpler'}</button>
                  {step > 0 && <button onClick={() => goTo(step - 1)} className={link}>Back</button>}
                </div>
              </section>
            )}

            {way === 'show' && isQuiz && (
              <section>
                <h1 className={styles.question}>{quiz.question}</h1>
                <div className="mt-4 grid gap-2">
                  {quiz.options.map((option, index) => (
                    <button
                      key={option.text}
                      onClick={() => setPicked(index)}
                      disabled={choice?.correct}
                      aria-pressed={picked === index}
                      className="btn justify-start text-left aria-pressed:bg-accent disabled:opacity-100"
                    >
                      {option.text}
                    </button>
                  ))}
                </div>
                <p role="status" className="mt-4 text-lg leading-snug">{choice?.reply}</p>
                {plantFailed && <p role="alert" className="mt-3 text-destructive">That wasn’t saved. Check your connection and try again.</p>}
                <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2">
                  {choice?.correct && <button onClick={plant} disabled={isPlanting} className="btn btn-fill">{lesson.finished_at ? 'Back to my island' : 'Plant it on my island'}</button>}
                  {!choice?.correct && <button onClick={() => goTo(last - 1)} className={link}>Look again</button>}
                </div>
              </section>
            )}

            {way === 'tell' && (
              <section>
                <h1 className={styles.heading}>{story.title}</h1>
                {story.paragraphs.map((paragraph) => <p key={paragraph} className={styles.story}>{paragraph}</p>)}
                <button onClick={() => { choose('show'); goTo(last); }} className="btn btn-fill mt-6">I’ve got it, ask me</button>
              </section>
            )}

            {way === 'try' && (
              <section className={styles.tryNote}>
                <h1 className={styles.heading}>Go on, break it.</h1>
                <p className={styles.body}>Change something and watch what else moves. You can’t get this wrong.</p>
                {play.code && <button onClick={() => build(true)} className={`${link} mt-3`}>Build me a different one</button>}
              </section>
            )}
          </div>
          <div className={styles.ask}><AskGenie lessonId={id} step={Math.min(step, last - 1)} /></div>
        </div>
      </main>
    </div>
  );
};
