'use client';

import { useEffect, useRef } from 'react';
import { createDrawing, type Drawing } from '@/lib/art/drawing';
import { createLessonArt } from '@/lib/art/lesson-art';
import { CANVAS, type LessonContent } from '@/lib/lessons/schema';

interface IllustrationProps {
  content: LessonContent;
  progress: number;
  alt: string;
}

const SPEED = 0.085;

export const Illustration = ({ content, progress, alt }: IllustrationProps) => {
  const frameRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<HTMLDivElement>(null);
  const goalRef = useRef(progress);

  useEffect(() => { goalRef.current = progress; }, [progress]);

  useEffect(() => {
    const [box, scene] = [frameRef.current, sceneRef.current];
    if (!box || !scene) return;
    const drawing: Drawing = createDrawing(scene, createLessonArt(content));
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let [now, last, frame] = [Math.max(0, goalRef.current - 1 / content.steps.length), performance.now(), 0];

    const resize = () => {
      const { clientWidth: width, clientHeight: height } = box;
      const scale = Math.min(width / CANVAS.width, height / CANVAS.height);
      scene.style.setProperty('--pen', scale < 0.55 ? '2.3rem' : '1.95rem');
      scene.style.transform = `translate(${(width - CANVAS.width * scale) / 2}px,${(height - CANVAS.height * scale) / 2}px) scale(${scale})`;
    };
    const observer = new ResizeObserver(resize);
    observer.observe(box);
    resize();

    const tick = (time: number) => {
      const step = Math.min(0.2, (time - last) / 1000) * SPEED * (goalRef.current < now ? 4 : 1);
      last = time;
      if (now !== goalRef.current) {
        now = calm || Math.abs(goalRef.current - now) <= step ? goalRef.current : now + Math.sign(goalRef.current - now) * step;
        drawing.paint(now);
      }
      frame = requestAnimationFrame(tick);
    };
    drawing.paint(now);
    frame = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      drawing.remove();
    };
  }, [content]);

  return (
    <div ref={frameRef} role="img" aria-label={alt} className="relative h-full w-full overflow-hidden">
      <div ref={sceneRef} aria-hidden className="absolute left-0 top-0 origin-top-left" style={CANVAS} />
    </div>
  );
};
