'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { NotebookText, Sparkles, Upload } from 'lucide-react';

const EXAMPLES = ['How does photosynthesis work?', 'Quadratic equations', 'Causes of World War I'];

export const LearnComposer = () => {
  const router = useRouter();
  const [topic, setTopic] = useState('');
  const query = encodeURIComponent(topic.trim());

  const learn = () => router.push(query ? `/pulse?ask=${query}` : '/pulse');

  return (
    <div>
      <form
        onSubmit={(event) => { event.preventDefault(); learn(); }}
        className="rounded-2xl border border-input bg-card transition-shadow focus-within:border-primary focus-within:ring-4 focus-within:ring-primary/10"
      >
        <label htmlFor="topic" className="sr-only">What are you learning?</label>
        <textarea
          id="topic"
          rows={3}
          value={topic}
          onChange={(event) => setTopic(event.target.value)}
          onKeyDown={(event) => {
            if (event.key !== 'Enter' || event.shiftKey) return;
            event.preventDefault();
            learn();
          }}
          placeholder="Type a topic, or paste a question from class"
          className="block w-full resize-none bg-transparent px-5 pt-5 text-lg leading-relaxed outline-none placeholder:text-muted-foreground"
        />
        <div className="flex flex-wrap items-center gap-2 p-3">
          <Link
            href="/tools/study-kit"
            className="mr-auto flex h-11 basis-full items-center gap-2 rounded-xl px-3 sm:basis-auto text-[15px] font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <Upload size={18} aria-hidden /> Upload a file
          </Link>
          <button
            type="button"
            onClick={() => router.push(query ? `/tools/study-kit?prompt=${query}` : '/tools/study-kit')}
            className="flex h-11 flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-xl border sm:flex-none border-input px-4 text-[15px] font-semibold transition-colors hover:bg-muted"
          >
            <NotebookText size={18} aria-hidden /> Make a study kit
          </button>
          <button
            type="submit"
            className="flex h-11 flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-primary sm:flex-none px-5 text-[15px] font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
          >
            <Sparkles size={18} aria-hidden /> Teach me
          </button>
        </div>
      </form>

      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 px-1 text-sm text-muted-foreground">
        <span>Try</span>
        {EXAMPLES.map((example) => (
          <button key={example} onClick={() => setTopic(example)} className="py-1 underline decoration-border underline-offset-4 transition-colors hover:text-foreground hover:decoration-foreground">
            {example}
          </button>
        ))}
      </div>
    </div>
  );
};
