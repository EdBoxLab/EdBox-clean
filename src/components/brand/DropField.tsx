'use client';

import { useEffect, useRef } from 'react';
import { createDrops } from '@/lib/art/drops';
import { fitCanvas, isPortrait } from '@/lib/art/island';

interface Spot {
  x: number;
  y: number;
  scale: number;
}

interface DropFieldProps {
  text: string;
  place: (width: number, height: number, portrait: boolean) => Spot;
}

const shorten = (text: string) => text.length > 34 ? `${text.slice(0, 32).trim()}…` : text;

export const DropField = ({ text, place }: DropFieldProps) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const dropsRef = useRef<ReturnType<typeof createDrops> | null>(null);
  const textRef = useRef(text);
  const placeRef = useRef(place);

  useEffect(() => { placeRef.current = place; }, [place]);

  useEffect(() => {
    const changed = textRef.current !== text;
    textRef.current = text;
    if (!changed || !dropsRef.current) return;
    if (text.trim()) dropsRef.current.spell(shorten(text.trim()));
    else dropsRef.current.next();
  }, [text]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const family = getComputedStyle(document.body).getPropertyValue('--font-hedvig') || 'serif';
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const drops = createDrops(canvas, innerWidth < 760 ? 1800 : 3000, family);
    dropsRef.current = drops;
    let [frame, last] = [0, performance.now()];
    let mouse: [number, number] = [-999, -999];

    const resize = () => fitCanvas(canvas, canvas.clientWidth, canvas.clientHeight);
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    resize();
    const onMove = ({ clientX, clientY }: PointerEvent) => {
      const { left, top } = canvas.getBoundingClientRect();
      mouse = [clientX - left, clientY - top];
    };
    addEventListener('pointermove', onMove);
    const cycle = setInterval(() => { if (!textRef.current.trim() && !document.hidden) drops.next(); }, 4600);

    const tick = (now: number) => {
      const { clientWidth: width, clientHeight: height } = canvas;
      drops.draw({ ...placeRef.current(width, height, isPortrait(width, height)), time: now / 1000, gap: Math.min(0.2, (now - last) / 1000), mouse, calm });
      last = now;
      frame = requestAnimationFrame(tick);
    };
    document.fonts.load(`80px ${family}`).finally(() => {
      if (textRef.current.trim()) drops.spell(shorten(textRef.current.trim()));
      frame = requestAnimationFrame(tick);
    });

    return () => {
      cancelAnimationFrame(frame);
      clearInterval(cycle);
      observer.disconnect();
      removeEventListener('pointermove', onMove);
      dropsRef.current = null;
    };
  }, []);

  return <canvas ref={canvasRef} className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden />;
};
