'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';

const useCount = (goal: number) => {
  const [shown, setShown] = useState(goal);
  const now = useRef(goal);

  useEffect(() => {
    let last = performance.now();
    let frame = requestAnimationFrame(function tick(time) {
      const left = goal - now.current;
      now.current = Math.abs(left) < Math.abs(goal) * 0.004 + 0.05 ? goal : now.current + left * (1 - Math.exp(-(time - last) / 130));
      last = time;
      setShown(now.current);
      if (now.current !== goal) frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [goal]);

  return Number.isInteger(goal) ? Math.round(shown) : shown === goal ? goal : Number(shown.toFixed(1));
};

interface TouchProps {
  label: string;
  onTouch?: () => void;
  onHold?: (isDown: boolean) => void;
}

const isPress = ({ key }: { key: string }) => key === ' ' || key === 'Enter';

export const Touch = ({ label, onTouch, onHold }: TouchProps) => (
  <button
    onClick={onTouch}
    onPointerDown={() => onHold?.(true)}
    onPointerUp={() => onHold?.(false)}
    onPointerLeave={() => onHold?.(false)}
    onPointerCancel={() => onHold?.(false)}
    onKeyDown={(event) => isPress(event) && onHold?.(true)}
    onKeyUp={(event) => isPress(event) && onHold?.(false)}
    onBlur={() => onHold?.(false)}
    onContextMenu={(event) => onHold && event.preventDefault()}
    aria-label={label}
    className="absolute inset-0 cursor-pointer touch-manipulation select-none rounded-[inherit] outline-offset-[-6px]"
  />
);

export const Back = ({ onBack, children }: { onBack: () => void; children: ReactNode }) => (
  <button onClick={onBack} className="btn absolute text-foreground bottom-[clamp(14px,3vh,28px)] right-[clamp(14px,3vw,28px)] min-h-11 bg-white/70 px-4 py-2 hover:bg-white">{children}</button>
);

export const Figure = ({ side, value, unit, name, isWrong = false }: { side: 'left' | 'right'; value: number; unit: string; name: string; isWrong?: boolean }) => (
  <p className={`pointer-events-none absolute top-[clamp(14px,3vh,28px)] ${side === 'left' ? 'left-[clamp(16px,3vw,32px)]' : 'right-[clamp(16px,3vw,32px)] text-right'}`}>
    <span className="pen block [--pen:1.6rem]">{name}</span>
    <span className={`font-display text-[clamp(1.9rem,3.6vw,3.2rem)] leading-none tabular-nums transition-colors ${isWrong ? 'text-destructive' : ''}`}>{useCount(value).toLocaleString('en-GB')}</span>
    {' '}<span className="ml-1 font-medium max-sm:ml-0 max-sm:block">{unit}</span>
  </p>
);

export const Hint = ({ children }: { children: ReactNode }) => (
  <p role="status" className="pen pointer-events-none absolute bottom-[clamp(18px,3.5vh,34px)] left-[clamp(16px,3vw,32px)] -rotate-2">{children}</p>
);
