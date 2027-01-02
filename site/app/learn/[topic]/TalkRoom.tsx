'use client';

import 'katex/dist/katex.min.css';
import { useMemo } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Room } from '@/app/pulse/Room';
import { TALKS } from '../../../talks';
import { SCENES } from '../../../talks/scenes';
import { useTalk } from '../../../talks/useTalk';

export const TalkRoom = ({ slug }: { slug: string }) => {
  const router = useRouter();
  const index = TALKS.findIndex((talk) => talk.slug === slug);
  const others = useMemo(() => [...TALKS.slice(index + 1), ...TALKS.slice(0, index)], [index]);
  const talk = useTalk(TALKS[index], others, ({ slug: next }) => router.push(`/learn/${next}`));

  return (
    <Room
      messages={talk.messages}
      boards={talk.boards}
      activeId={talk.activeId}
      isThinking={talk.isThinking}
      isDrawing={talk.isDrawing}
      choices={talk.choices}
      placeholder="Tap a reply, or type"
      scenes={SCENES}
      home={{ href: '/learn', label: 'All questions' }}
      tools={<Link href={`/learn/${others[0].slug}`} className="flex h-11 items-center rounded-full px-3 font-semibold transition-colors hover:bg-white">Next question</Link>}
      onAsk={talk.ask}
      onSelect={talk.select}
      onClose={talk.close}
      onUpdate={talk.update}
      onRunCode={() => undefined}
    />
  );
};
