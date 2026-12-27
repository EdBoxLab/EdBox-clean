'use client';

import { useState } from 'react';
import Link from 'next/link';
import { BackIcon } from '@/components/brand/icons';
import { KitCover } from '@/components/brand/KitCover';
import ShareButton from '@/components/ShareButton';
import { Deck } from './Deck';
import { KindArt } from './KindArt';
import { KitNotes, type NoteSet } from './KitNotes';
import { MindMap } from './MindMap';
import { MakeMore, type MoreKind } from './MakeMore';
import { Quiz } from './Quiz';
import { normalizeContent } from '../utils';

export interface StudyKit {
  id: string;
  title: string;
  content_types: string[];
  generated_content: any;
  created_at: string;
}

interface KitViewProps {
  kit: StudyKit;
  user: { id: string; email?: string; user_metadata?: { full_name?: string } } | null;
  onChange: () => Promise<void>;
}

const TABS = [['flashcards', 'Flashcards'], ['quizzes', 'Quiz'], ['notes', 'Notes'], ['mindmaps', 'Mind map']];
const pill = 'h-11 max-w-64 truncate rounded-[20px_16px_22px_18px] bg-secondary px-4 font-semibold transition-colors hover:bg-accent aria-pressed:bg-foreground aria-pressed:text-white';

const hasSome = (content: any, kind: string) => {
  const value = content?.[kind];
  if (Array.isArray(value)) return value.length > 0;
  if (kind === 'notes') return !!value && Object.values(value).some((text) => typeof text === 'string' && text.trim());
  return !!value?.branches?.length;
};

export const KitView = ({ kit, user, onChange }: KitViewProps) => {
  const { normalized: whole, chapterInfo: { chapters } } = normalizeContent(kit.generated_content, kit.content_types ?? []);
  const [chapter, setChapter] = useState<number | null>(null);
  const [tab, setTab] = useState<string | null>(null);
  const content = chapter === null || !chapters[chapter] ? whole : normalizeContent(chapters[chapter], []).normalized;
  const tabs = TABS.filter(([kind]) => hasSome(whole, kind));
  const active = tab ?? tabs[0]?.[0];
  const key = `${kit.id}-${chapter}-${active}`;

  return (
    <div>
      <div className="flex items-center justify-between gap-4">
        <Link href="/tools/study-kit" className="flex h-11 items-center gap-2 font-semibold text-genie hover:text-foreground"><BackIcon size={19} aria-hidden /> All kits</Link>
        <ShareButton
          content={{ type: 'studylist', id: kit.id, title: kit.title, description: 'A study kit made with EdBox', creatorName: user?.user_metadata?.full_name || 'EdBox learner' }}
          userId={user?.id}
          variant="button"
          size="md"
          showCount
        />
      </div>
      <div className="mt-2 flex items-center gap-[clamp(16px,3vw,40px)]">
        <KitCover id={kit.id} title="" className="w-[clamp(56px,6.5vw,92px)] shrink-0" />
        <h1 className="text-[clamp(1.9rem,4.4vw,3.8rem)] leading-none">{kit.title}</h1>
      </div>

      <div role="tablist" aria-label="What to study" className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {tabs.map(([kind, name]) => (
          <button key={kind} role="tab" aria-selected={active === kind} onClick={() => setTab(kind)} className="flex min-h-16 items-center gap-2 whitespace-nowrap rounded-[28px_22px_30px_24px] bg-secondary px-3 py-2 text-left sm:gap-3 sm:px-4 sm:text-lg font-semibold transition-colors hover:bg-accent aria-selected:bg-accent">
            <KindArt kind={kind} className={`h-9 shrink-0 transition sm:h-11 ${active === kind ? '' : 'opacity-50 grayscale'}`} />
            {name}
          </button>
        ))}
      </div>

      {chapters.length > 1 && (
        <div role="group" aria-label="Chapter" className="mt-5 flex flex-wrap gap-1.5">
          <button aria-pressed={chapter === null} onClick={() => setChapter(null)} className={pill}>Everything</button>
          {chapters.map(({ id, title }: { id?: string; title: string }, index: number) => <button key={id ?? index} aria-pressed={chapter === index} onClick={() => setChapter(index)} className={pill}>{title}</button>)}
        </div>
      )}

      <div key={key} role="tabpanel" className="mt-[clamp(28px,3.4vw,48px)] animate-in fade-in duration-500">
        {!hasSome(content, active) ? <p className="py-10 text-center text-lg">{tabs.length ? 'There’s none of this in that chapter.' : 'This kit is empty. Try making it again.'}</p>
          : active === 'flashcards' ? <Deck cards={content.flashcards} />
            : active === 'quizzes' ? <Quiz questions={content.quizzes} />
              : active === 'notes' ? <KitNotes notes={content.notes as NoteSet} />
                : <MindMap map={content.mindmaps} />}
      </div>

      {user && active && active !== 'mindmaps' && <MakeMore key={active} kitId={kit.id} kind={active as MoreKind} onDone={onChange} />}
    </div>
  );
};
