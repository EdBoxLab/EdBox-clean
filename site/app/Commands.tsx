'use client';

import { useState } from 'react';

const COMMANDS = [
  'git clone -b rebuild-frontend-and-security https://github.com/EdBoxLab/EdBox-clean.git edbox',
  'cd edbox',
  'npm install',
  'npm run local',
];

export const Commands = () => {
  const [label, setLabel] = useState('Copy');

  const copy = async () => {
    const isCopied = await navigator.clipboard.writeText(COMMANDS.join('\n')).then(() => true, () => false);
    setLabel(isCopied ? 'Copied' : 'Select it by hand');
    setTimeout(() => setLabel('Copy'), 2000);
  };

  return (
    <div className="rounded-[30px_24px_32px_26px] bg-[#0b2e2b] p-[clamp(18px,3vw,32px)]">
      <ol className="space-y-3 font-mono text-[15px] leading-relaxed text-[#eaf4ee]">
        {COMMANDS.map((command) => <li key={command} className="[overflow-wrap:anywhere]">{command}</li>)}
      </ol>
      <button onClick={copy} aria-live="polite" className="btn mt-6 bg-white text-[#123f3b] hover:bg-[#d3e4dc]">{label}</button>
    </div>
  );
};
