'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { fitCanvas } from '@/lib/art/island';

interface WorldProps {
  name: string;
  count: number;
  frame: number;
  pace?: number;
  zoom?: number;
  label: string;
  nightFrom?: number;
  loop?: [from: number, length: number];
  children?: ReactNode;
}

const CATCH_UP = 16;
const SAFE = { width: 0.74, height: 0.86 };

const load = (name: string, count: number, size: 'lg' | 'sm', first: number, onLoad: () => void) => {
  const frames: (HTMLImageElement | undefined)[] = [];
  const queue = [...new Set([first, ...Array.from({ length: count }, (_, i) => i)])];
  let isStopped = false;
  const next = () => {
    const index = queue.shift();
    if (index === undefined || isStopped) return;
    const image = new Image();
    image.onload = () => {
      frames[index] = image;
      onLoad();
      next();
    };
    image.onerror = next;
    image.src = `/worlds/${name}/${size}/${String(index).padStart(3, '0')}.webp`;
  };
  for (let i = 0; i < 6; i++) next();
  return {
    at: (position: number) => {
      for (let gap = 0; gap < count; gap++) {
        const frame = frames[position - gap] ?? frames[position + gap];
        if (frame) return frame;
      }
    },
    stop: () => { isStopped = true; },
  };
};

const draw = (context: CanvasRenderingContext2D, image: HTMLImageElement, width: number, height: number, zoom: number) => {
  const side = Math.min(Math.max(width, height), height / SAFE.height, width / SAFE.width) * zoom;
  const [x, y] = [(width - side) / 2, (height - side) / 2];
  const edge = image.width;
  if (x > 0) {
    context.drawImage(image, 0, 0, 2, edge, 0, y, x + 1, side);
    context.drawImage(image, edge - 2, 0, 2, edge, x + side - 1, y, x + 2, side);
  }
  if (y > 0) {
    context.drawImage(image, 0, 0, edge, 2, x, 0, side, y + 1);
    context.drawImage(image, 0, edge - 2, edge, 2, x, y + side - 1, side, y + 2);
  }
  context.drawImage(image, x, y, side, side);
};

export const World = ({ name, count, frame, pace = 15, zoom = 1, label, loop, nightFrom = Infinity, children }: WorldProps) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isNight, setIsNight] = useState(false);
  const goal = useRef(frame);
  const beat = useRef({ loop, pace });

  useEffect(() => { goal.current = frame; }, [frame]);
  useEffect(() => { beat.current = { loop, pace }; });

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext('2d');
    if (!canvas || !context) return;
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let [now, last, request] = [goal.current, performance.now(), 0];
    let shown: HTMLImageElement | undefined;

    const paint = () => {
      const image = frames.at(beat.current.loop ? Math.floor(now) : Math.round(now));
      if (!image) return;
      shown = image;
      setIsNight(now >= nightFrom);
      draw(context, image, canvas.clientWidth, canvas.clientHeight, zoom);
    };
    const frames = load(name, count, Math.min(innerWidth, innerHeight) < 700 ? 'sm' : 'lg', goal.current, paint);
    const observer = new ResizeObserver(() => {
      fitCanvas(canvas, canvas.clientWidth, canvas.clientHeight);
      paint();
    });
    observer.observe(canvas);

    const tick = (time: number) => {
      const gap = Math.min(1, (time - last) / 1000);
      last = time;
      const { loop: cycle, pace: speed } = beat.current;
      if (cycle) {
        const [from, length] = cycle;
        const start = now >= from && now < from + length ? now - from : 0;
        now = from + (start + gap * speed * (calm ? 0.25 : 1)) % length;
        if (frames.at(Math.floor(now)) !== shown) paint();
      } else if (now !== goal.current) {
        const behind = Math.abs(goal.current - now);
        const step = gap * speed * Math.max(goal.current < now ? 2 : 1, behind / CATCH_UP);
        now = calm || Math.abs(goal.current - now) <= step ? goal.current : now + Math.sign(goal.current - now) * step;
        if (frames.at(Math.round(now)) !== shown) paint();
      }
      request = requestAnimationFrame(tick);
    };
    request = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(request);
      observer.disconnect();
      frames.stop();
    };
  }, [name, count, zoom, nightFrom]);

  return (
    <div className={`relative h-full min-h-[340px] overflow-hidden rounded-[inherit] bg-[#b9cac0] transition-colors duration-500 ${isNight ? 'text-white' : ''}`}>
      <canvas ref={canvasRef} role="img" aria-label={label} className="absolute inset-0 h-full w-full" />
      {children}
    </div>
  );
};
