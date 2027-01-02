'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Welcome } from '@/app/pulse/components/Welcome';
import { Logo } from '@/components/brand/Logo';
import { TALKS } from '../../talks';
import { findClosest } from '../../talks/match';

const Bar = () => (
  <header className="absolute inset-x-0 top-0 z-40 flex h-16 items-center justify-between px-[clamp(20px,3.4vw,64px)] lg:h-20">
    <Logo />
    <Link href="/#run" className="btn btn-fill min-h-11 px-4 py-2">Get EdBox</Link>
  </header>
);

export const Hello = () => {
  const router = useRouter();
  const [isStuck, setIsStuck] = useState(false);

  const ask = (text: string) => {
    const closest = findClosest(text, TALKS.map(({ turns }) => turns[0].ask));
    const talk = TALKS.find(({ turns }) => turns[0].ask === closest);
    if (talk) router.push(`/learn/${talk.slug}`);
    else setIsStuck(true);
  };

  return (
    <Welcome
      bar={<Bar />}
      starters={TALKS.map(({ turns }) => turns[0].ask)}
      isThinking={false}
      live="off"
      onAsk={ask}
      note={isStuck && <>I don’t have that one here. Tap one of these five, or <Link href="/#run" className="font-semibold text-genie hover:text-foreground">get EdBox</Link> and ask me anything.</>}
      placeholder="Or type your own"
      isGuided
    />
  );
};
