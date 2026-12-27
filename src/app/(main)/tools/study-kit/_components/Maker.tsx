'use client';

import { useRef, useState, type DragEvent } from 'react';
import { useRouter } from 'next/navigation';
import { ClipIcon, CloseIcon } from '@/components/brand/icons';
import posthog from 'posthog-js';
import { Genie } from '@/components/brand/Genie';
import { runJob, SignedOut } from '@/lib/jobs';
import { FILE_TYPES, MAX_FILE_SIZE, readFile } from '@/lib/read-file';
import { KindArt } from './KindArt';

interface Chapter {
  id: string;
  title: string;
  summary: string;
  keyTopics: string[];
  learningObjectives: string[];
  sourceContext: string;
}

interface Progress {
  done: number;
  total: number;
  ready: string[];
}

const KINDS = [['flashcards', 'Flashcards'], ['quizzes', 'Quiz'], ['notes', 'Notes'], ['mindmaps', 'Mind map']];
const COUNTS = [5, 10, 20, 30];
const DEPTHS = [['summary', 'Short'], ['coverage', 'Everything'], ['deepdive', 'In depth'], ['shi', 'Surprise me']];
const MADE: Record<string, string> = {
  flashcards: 'Flashcards are ready', quizzes: 'Your quiz is ready', mindmaps: 'Mind map drawn',
  'notes/deepExplanation': 'Notes written', 'notes/cheatsheet': 'Cheatsheet done', 'notes/application': 'Real-life examples found', 'notes/tables': 'Tables laid out',
};

const pill = 'h-11 rounded-[20px_16px_22px_18px] px-4 font-semibold transition-colors bg-secondary hover:bg-accent aria-pressed:bg-foreground aria-pressed:text-white';

const Choice = <T extends string | number>({ label, options, value, onChange }: { label: string; options: [T, string][]; value: T; onChange: (value: T) => void }) => (
  <div role="group" aria-label={label}>
    <p className="mb-2 font-semibold">{label}</p>
    <div className="flex flex-wrap gap-1.5">
      {options.map(([option, name]) => <button key={option} type="button" aria-pressed={value === option} onClick={() => onChange(option)} className={pill}>{name}</button>)}
    </div>
  </div>
);

export const Maker = ({ initialTopic }: { initialTopic: string }) => {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [topic, setTopic] = useState(initialTopic);
  const [file, setFile] = useState<File | null>(null);
  const [kinds, setKinds] = useState(['flashcards', 'quizzes']);
  const [count, setCount] = useState(10);
  const [depth, setDepth] = useState('coverage');
  const [stage, setStage] = useState<'plan' | 'reading' | 'choosing' | 'making'>('plan');
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [skipped, setSkipped] = useState<string[]>([]);
  const [progress, setProgress] = useState<Progress>({ done: 0, total: 0, ready: [] });
  const [isDragging, setIsDragging] = useState(false);
  const [error, setError] = useState('');

  const choose = (next?: File) => {
    setError('');
    if (!next) return;
    if (next.size > MAX_FILE_SIZE) return setError('That file is over 10 MB. Try splitting it into parts.');
    setFile(next);
  };

  const drop = (event: DragEvent) => {
    event.preventDefault();
    setIsDragging(false);
    choose(event.dataTransfer.files[0]);
  };

  const fail = (reason: Error, back: 'plan' | 'choosing') => {
    if (reason instanceof SignedOut) return router.push('/login');
    setError(reason.message);
    setStage(back);
  };

  const make = async (picked: Chapter[]) => {
    setError('');
    setProgress({ done: 0, total: 0, ready: [] });
    setStage('making');
    try {
      const { id } = await runJob<{ id: string }, Progress>('/api/study-kit/generate', {
        prompt: topic.trim(), contentTypes: kinds, itemCount: count, notesDepth: depth, fileName: file?.name, chapters: picked,
      }, setProgress);
      posthog.capture('study_kit_generated', { content_types: kinds, item_count: count, notes_depth: depth, has_file: !!file, chapters: picked.length });
      router.push(`/tools/study-kit?id=${id}`);
    } catch (reason) {
      fail(reason as Error, picked.length > 1 ? 'choosing' : 'plan');
    }
  };

  const start = async () => {
    if (!file) return make([]);
    setError('');
    setStage('reading');
    try {
      const { chapters: found } = await runJob<{ chapters: Chapter[] }>('/api/study-kit/chapters', await readFile(file));
      if (found.length < 2) return make(found);
      setChapters(found);
      setSkipped([]);
      setStage('choosing');
    } catch (reason) {
      fail(reason as Error, 'plan');
    }
  };

  if (stage === 'reading' || stage === 'making') {
    const { done, total, ready } = progress;
    const news = stage === 'reading' ? 'Reading your notes' : total ? `${done} of ${total} done` : 'Getting started';
    const finished = Object.entries(MADE).flatMap(([name, words]) => {
      const times = ready.filter((item) => item === name).length;
      return times ? [`${words}${times > 1 ? ` for ${times} chapters` : ''}`] : [];
    });
    return (
      <div className="grid min-h-[60vh] place-items-center text-center">
        <div>
          <Genie className="mx-auto h-28 w-28" isThinking />
          <h1 role="status" className="mt-7 text-[clamp(2.2rem,5.4vw,4.2rem)] leading-none">{news}</h1>
          <ul aria-live="polite" className="mt-6 min-h-40 space-y-1 text-lg">
            {finished.map((words) => <li key={words} className="animate-in fade-in slide-in-from-bottom-2 duration-500">{words}</li>)}
            {!finished.length && <li className="mx-auto max-w-sm text-muted-foreground">{stage === 'reading' ? 'I’m finding where each chapter starts.' : 'This can take a few minutes. It’s saved to your kits even if you leave.'}</li>}
          </ul>
        </div>
      </div>
    );
  }

  if (stage === 'choosing') {
    const picked = chapters.filter(({ id }) => !skipped.includes(id));
    return (
      <div>
        <button onClick={() => setStage('plan')} className="py-2 font-semibold text-genie hover:text-foreground">Back</button>
        <h1 className="mt-2 max-w-3xl text-[clamp(2.3rem,5.4vw,4.4rem)] leading-none">I found {chapters.length} chapters. Which ones do you need?</h1>
        <ul className="mt-8 grid gap-3 md:grid-cols-2">
          {chapters.map(({ id, title, summary }) => {
            const isPicked = !skipped.includes(id);
            return (
              <li key={id}>
                <button
                  aria-pressed={isPicked}
                  onClick={() => setSkipped(isPicked ? [...skipped, id] : skipped.filter((other) => other !== id))}
                  className="h-full w-full rounded-[26px_20px_28px_22px] bg-secondary p-5 text-left opacity-55 transition hover:opacity-80 aria-pressed:bg-accent aria-pressed:opacity-100"
                >
                  <span className="block text-xl font-semibold">{title}</span>
                  {summary && <span className="mt-1 block leading-relaxed">{summary}</span>}
                </button>
              </li>
            );
          })}
        </ul>
        {error && <p role="alert" className="mt-5 font-medium text-destructive">{error}</p>}
        <button onClick={() => make(picked)} disabled={!picked.length} className="btn btn-fill mt-7 text-lg">{picked.length === 1 ? 'Make my kit from 1 chapter' : `Make my kit from ${picked.length} chapters`}</button>
      </div>
    );
  }

  const needsCount = kinds.includes('flashcards') || kinds.includes('quizzes');
  return (
    <div className="grid gap-x-[clamp(32px,6vw,96px)] gap-y-10 lg:grid-cols-[1.05fr_1fr]">
      <div className="flex flex-col">
        <h1 className="text-[clamp(2.5rem,6vw,5rem)] leading-[0.98]">What are you revising?</h1>
        <div
          onDragOver={(event) => { event.preventDefault(); setIsDragging(true); }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={drop}
          className={`mt-7 flex min-h-56 flex-1 flex-col rounded-[34px_28px_36px_30px] p-3 transition-colors focus-within:bg-accent ${isDragging ? 'bg-[#bfd6cb]' : 'bg-secondary'}`}
        >
          <textarea
            value={topic}
            onChange={(event) => setTopic(event.target.value)}
            maxLength={20000}
            aria-label="What are you revising?"
            placeholder={file ? 'Anything I should focus on?' : 'Type a topic, paste your notes, or drop a file here'}
            className="min-h-32 w-full flex-1 resize-none px-4 pt-3 text-xl leading-relaxed outline-none placeholder:text-[#55706c]"
            style={{ background: 'none' }}
          />
          <div className="flex flex-wrap items-center gap-2">
            {file ? (
              <span className="flex h-12 max-w-full items-center gap-2 rounded-[22px_18px_24px_19px] bg-white pl-4 pr-1 font-semibold">
                <ClipIcon size={18} className="shrink-0" aria-hidden /> <span className="truncate">{file.name}</span>
                <button onClick={() => setFile(null)} aria-label={`Remove ${file.name}`} className="grid h-10 w-10 shrink-0 place-items-center rounded-full hover:bg-secondary"><CloseIcon size={17} aria-hidden /></button>
              </span>
            ) : (
              <button onClick={() => inputRef.current?.click()} className="flex h-12 items-center gap-2 rounded-[22px_18px_24px_19px] bg-white px-5 font-semibold transition-colors hover:bg-accent"><ClipIcon size={18} aria-hidden /> Add a file</button>
            )}
            <input ref={inputRef} type="file" accept={FILE_TYPES} className="hidden" onChange={(event) => { choose(event.target.files?.[0]); event.target.value = ''; }} />
          </div>
        </div>
      </div>

      <div className="flex flex-col justify-end">
        <div role="group" aria-label="What should I make?" className="grid grid-cols-2 gap-3">
          {KINDS.map(([id, name]) => {
            const isOn = kinds.includes(id);
            return (
              <button
                key={id}
                aria-pressed={isOn}
                onClick={() => setKinds(isOn ? kinds.filter((kind) => kind !== id) : [...kinds, id])}
                className="group rounded-[28px_22px_30px_24px] bg-secondary px-4 pb-4 pt-3 text-center transition-colors hover:bg-accent aria-pressed:bg-accent"
              >
                <KindArt kind={id} className={`mx-auto h-[clamp(5.4rem,10vw,7.6rem)] transition duration-300 ${isOn ? 'group-hover:-rotate-3' : 'opacity-50 grayscale'}`} />
                <span className={`mt-1 block text-lg font-semibold ${isOn ? '' : 'text-muted-foreground'}`}>{name}</span>
              </button>
            );
          })}
        </div>
        <div className="mt-6 flex flex-wrap gap-x-8 gap-y-5">
          {needsCount && <Choice label="How many of each?" options={COUNTS.map((n) => [n, String(n)])} value={count} onChange={setCount} />}
          {kinds.includes('notes') && <Choice label="What kind of notes?" options={DEPTHS as [string, string][]} value={depth} onChange={setDepth} />}
        </div>
        {error && <p role="alert" className="mt-5 font-medium text-destructive">{error}</p>}
        <button onClick={start} disabled={!kinds.length || !(topic.trim() || file)} className="btn btn-fill mt-7 min-h-14 text-lg">Make my kit</button>
      </div>
    </div>
  );
};
