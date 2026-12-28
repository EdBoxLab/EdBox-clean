'use client';

import { useState } from 'react';

const PROMPT = [
  'Set up EdBox on this computer from https://github.com/EdBoxLab/EdBox-clean',
  'Follow "For the agent" in its README. You will be the AI inside it, so don’t ask me for API keys.',
  'Ask me before you install anything. When it’s ready, give me the link and keep powering it.',
];

export const Prompt = () => {
  const [label, setLabel] = useState('Copy this');

  const copy = async () => {
    const isCopied = await navigator.clipboard.writeText(PROMPT.join('\n')).then(() => true, () => false);
    setLabel(isCopied ? 'Copied' : 'Select it by hand');
    setTimeout(() => setLabel('Copy this'), 2000);
  };

  return (
    <div className="rounded-[30px_24px_32px_26px] bg-[#0b2e2b] p-[clamp(20px,3vw,36px)]">
      <div className="space-y-4 text-lg leading-relaxed text-[#eaf4ee]">
        {PROMPT.map((line) => <p key={line} className="[overflow-wrap:anywhere]">{line}</p>)}
      </div>
      <button onClick={copy} aria-live="polite" className="btn mt-7 bg-white text-[#123f3b] hover:bg-[#d3e4dc]">{label}</button>
    </div>
  );
};
