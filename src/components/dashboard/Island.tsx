'use client';

import { useEffect, useRef, useState } from 'react';
import type { SubjectTree } from '@/hooks/useLessons';
import { drawIsland, fitCanvas, isPortrait, loadIsland, placeIsland, type Placement } from '@/lib/art/island';
import styles from './island.module.css';

interface IslandProps {
  trees: SubjectTree[];
  isReady: boolean;
  isGrowing: boolean;
  selected: string | null;
  watered: string | null;
  onSelect: (subject: string) => void;
  onPlace: (bottom: number) => void;
}

interface Spot {
  x: number;
  y: number;
  width: number;
  height: number;
  tag: { x: number; y: number; side: 'left' | 'right' };
}

const spot = (x: number, y: number, width: number, height: number, tagX: number, tagY: number, side: 'left' | 'right'): Spot =>
  ({ x, y, width, height, tag: { x: tagX, y: tagY, side } });

export const MAX_TREES = 4;

const STAGES: { frame: number; spots: Spot[] }[] = [
  { frame: 14, spots: [] },
  { frame: 24, spots: [spot(1160, 215, 330, 310, 1030, 80, 'left')] },
  { frame: 30, spots: [spot(1180, 230, 310, 300, 1050, 100, 'left'), spot(980, 365, 175, 180, 930, 250, 'left')] },
  { frame: 36, spots: [spot(1185, 230, 310, 290, 1060, 100, 'left'), spot(1000, 365, 170, 160, 925, 270, 'left'), spot(1270, 455, 140, 160, 1330, 380, 'right')] },
  { frame: 59, spots: [spot(1190, 245, 260, 260, 1075, 120, 'left'), spot(1055, 365, 145, 145, 990, 265, 'left'), spot(1210, 450, 125, 150, 1290, 375, 'right'), spot(960, 440, 100, 110, 945, 350, 'left')] },
];

const drainColour = (context: CanvasRenderingContext2D, { x, y, width, height }: Spot, place: Placement, amount: number) => {
  if (!amount) return;
  const wash = context.createRadialGradient(0, 0, 0, 0, 0, 1);
  wash.addColorStop(0.8, `rgba(128,128,128,${amount * 0.9})`);
  wash.addColorStop(1, 'rgba(128,128,128,0)');
  context.save();
  context.globalCompositeOperation = 'saturation';
  context.translate(place.x + x * place.scale, place.y + y * place.scale);
  context.scale(width * 0.58 * place.scale, height * 0.58 * place.scale);
  context.fillStyle = wash;
  context.fillRect(-1, -1, 2, 2);
  context.restore();
};

export const Island = ({ trees, isReady, isGrowing, selected, watered, onSelect, onPlace }: IslandProps) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [place, setPlace] = useState<Placement | null>(null);
  const [isGrown, setIsGrown] = useState(false);
  const thirstRef = useRef<Record<string, number>>({});
  const paintRef = useRef<() => void>(() => undefined);
  const planted = isReady ? trees.slice(0, MAX_TREES) : [];
  const count = planted.length;
  const subjectKey = planted.map(({ subject }) => subject).join('|');
  const thirstKey = planted.map(({ subject, thirsty }) => `${subject}:${!!thirsty}`).join('|');
  const { frame: goal, spots } = STAGES[isReady ? count : 0];

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext('2d');
    if (!canvas || !context) return;
    const subjects = subjectKey.split('|');
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const from = calm || !isReady ? goal : isGrowing && count ? STAGES[count - 1].frame : Math.max(1, goal - 8);
    const duration = isGrowing ? 3600 : 1300;
    let [now, started, frame, screen] = [from, 0, 0, innerHeight];
    let current: Placement;
    let shownWidth = 0;

    const paint = () => {
      const image = island.at(now);
      if (!image) return;
      drawIsland(context, image, canvas.clientWidth, canvas.clientHeight, current);
      spots.forEach((tree, index) => drainColour(context, tree, current, thirstRef.current[subjects[index]] ?? 0));
    };
    paintRef.current = paint;
    const island = loadIsland(paint, { from, to: goal, size: Math.min(innerWidth, innerHeight) < 760 ? 'sm' : 'lg' });

    const resize = () => {
      const { clientWidth: width, clientHeight: height } = canvas;
      if (Math.abs(width - shownWidth) > 1) screen = innerHeight;
      shownWidth = width;
      const portrait = isPortrait(width, screen);
      current = portrait ? placeIsland(width, screen, 0.5) : placeIsland(width, height);
      const ratio = Math.min(devicePixelRatio || 1, 2);
      if (canvas.width !== Math.round(width * ratio) || canvas.height !== Math.round(height * ratio)) fitCanvas(canvas, width, height);
      setPlace(current);
      onPlace(portrait ? current.y + 805 * current.scale : 0);
      paint();
    };
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    resize();

    const tick = (time: number) => {
      started ||= time;
      const t = Math.min(1, (time - started) / duration);
      now = from + (goal - from) * (1 - (1 - t) ** 3);
      paint();
      if (t < 1) frame = requestAnimationFrame(tick);
      else if (isReady) setIsGrown(true);
    };
    const wait = setInterval(() => {
      if (!island.at(goal)) return;
      clearInterval(wait);
      frame = requestAnimationFrame(tick);
    }, 60);

    return () => {
      clearInterval(wait);
      cancelAnimationFrame(frame);
      observer.disconnect();
      island.stop();
    };
  }, [isReady, isGrowing, count, goal, spots, subjectKey, onPlace]);

  useEffect(() => {
    let frame = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const step = (now - last) / 1900;
      last = now;
      let isMoving = false;
      planted.forEach(({ subject, thirsty }) => {
        const [shown, goalThirst] = [thirstRef.current[subject] ?? (thirsty ? 1 : 0), thirsty ? 1 : 0];
        thirstRef.current[subject] = shown + Math.sign(goalThirst - shown) * Math.min(step, Math.abs(goalThirst - shown));
        isMoving ||= thirstRef.current[subject] !== goalThirst;
      });
      paintRef.current();
      if (isMoving) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [thirstKey]);

  return (
    <div className="absolute inset-0 overflow-hidden">
      <canvas ref={canvasRef} className="h-full w-full" role="img" aria-label={count ? `Your island, with ${count === 1 ? 'one tree' : `${count} trees`}` : 'Your island, ready for its first tree'} />
      {place && (
        <div className="absolute left-0 top-0 h-[900px] w-[1600px] origin-top-left" style={{ transform: `translate(${place.x}px,${place.y}px) scale(${place.scale})`, '--unit': 1 / place.scale } as React.CSSProperties}>
          {planted.map(({ subject, thirsty }, index) => {
            const { x, y, width, height, tag } = spots[index];
            return (
              <div key={subject} className={`${styles.tree} ${isGrown ? styles.grown : ''}`}>
                {watered === subject && (
                  <div className={styles.rain} style={{ left: x - width / 2, top: y - height * 0.2, width }}>
                    {Array.from({ length: 14 }, (_, i) => <i key={i} style={{ left: `${(i * 37) % 100}%`, animationDelay: `${i * 0.09}s` }} />)}
                  </div>
                )}
                <button
                  onClick={() => onSelect(subject)}
                  aria-label={`${subject}${thirsty ? ', needs watering' : ''}`}
                  aria-pressed={selected === subject}
                  className={styles.spot}
                  style={{ left: x, top: y, width, height }}
                >
                  <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden><path pathLength="1" vectorEffect="non-scaling-stroke" d="M62 3C28-3 1 20 2 52c1 30 24 47 50 46 29-1 47-22 46-50C97 21 76 0 44 5" /></svg>
                </button>
                <div aria-hidden className={`${styles.tag} ${styles[tag.side]}`} style={{ left: tag.x, top: tag.y }}>
                  {subject}
                  {thirsty && <small>Needs two minutes</small>}
                </div>
              </div>
            );
          })}
          {isReady && !count && <div className={`${styles.tag} ${styles.first} ${isGrown ? styles.grown : ''}`}>Your first tree<br />goes right here</div>}
        </div>
      )}
    </div>
  );
};
