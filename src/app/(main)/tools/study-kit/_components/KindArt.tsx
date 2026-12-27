const INK = { fill: 'none', stroke: '#123f3b', strokeWidth: 2.4, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

const ART: Record<string, React.ReactNode> = {
  flashcards: (
    <>
      <path d="M22 44L70 26L88 74L40 92Z" fill="#6fb1dd" opacity="0.7" transform="translate(-3 3)" />
      <path d="M36 32L88 30L90 82L38 84Z" fill="#f7d9a8" opacity="0.95" transform="translate(3 2)" />
      <ellipse cx="66" cy="58" rx="14" ry="13" fill="#f08672" opacity="0.85" />
      <path d="M34 40L22 45L38 92L50 88M36 32L88 30L90 82L38 84Z" {...INK} />
      <path d="M54 60C56 49 74 46 77 57C79 69 58 74 54 60Z" {...INK} />
    </>
  ),
  quizzes: (
    <>
      <path d="M20 28C40 14 84 16 98 34C108 54 90 76 62 76L42 92L44 74C18 70 8 46 20 28Z" fill="#9ccb6b" opacity="0.8" transform="translate(-3 3)" />
      <ellipse cx="78" cy="38" rx="17" ry="13" fill="#f2d95c" opacity="0.75" />
      <path d="M20 28C40 14 84 16 98 34C108 54 90 76 62 76L42 92L44 74C18 70 8 46 20 28Z" {...INK} />
      <path d="M49 38C51 27 70 28 68 40C66 48 58 46 58 55M58 64L58.4 64.4" {...INK} strokeWidth={4} />
    </>
  ),
  notes: (
    <>
      <path d="M58 32C44 20 26 22 14 28L16 82C30 76 46 76 58 88C70 76 88 76 102 82L104 28C90 22 72 20 58 32Z" fill="#f6e3d2" transform="translate(2 3)" />
      <ellipse cx="36" cy="50" rx="13" ry="15" fill="#6fb1dd" opacity="0.65" />
      <path d="M70 66C68 48 80 38 94 40C94 56 84 66 70 66Z" fill="#86bf62" opacity="0.85" />
      <path d="M58 32C44 20 26 22 14 28L16 82C30 76 46 76 58 88C70 76 88 76 102 82L104 28C90 22 72 20 58 32ZM58 32L58 88" {...INK} />
      <path d="M70 66C68 48 80 38 94 40C94 56 84 66 70 66ZM70 66L85 49" {...INK} strokeWidth={2} />
    </>
  ),
  mindmaps: (
    <>
      <circle cx="58" cy="54" r="17" fill="#ffc93d" opacity="0.85" />
      <circle cx="22" cy="28" r="11" fill="#f08672" opacity="0.8" />
      <circle cx="97" cy="30" r="12" fill="#6fb1dd" opacity="0.8" />
      <circle cx="26" cy="86" r="11" fill="#86bf62" opacity="0.85" />
      <circle cx="94" cy="84" r="10" fill="#a58fca" opacity="0.8" />
      <path d="M43 45C38 42 34 38 31 34M73 45C79 42 84 38 87 36M46 67C40 71 36 75 33 78M71 66C77 71 82 75 86 78" {...INK} />
      <path d="M58 37C82 37 82 72 58 71C36 71 36 37 58 37ZM22 17C37 18 36 40 21 39C8 38 9 17 22 17ZM97 18C113 19 112 43 96 42C82 41 83 18 97 18ZM26 75C41 76 40 98 25 97C12 96 13 75 26 75ZM94 74C108 75 107 95 93 94C81 93 82 74 94 74Z" {...INK} />
    </>
  ),
};

export const KindArt = ({ kind, className = '' }: { kind: string; className?: string }) => (
  <svg viewBox="0 0 116 104" className={className} aria-hidden>{ART[kind]}</svg>
);
