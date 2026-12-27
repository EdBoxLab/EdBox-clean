'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Logo } from '@/components/brand/Logo';
import { createDrops } from '@/lib/art/drops';
import { fitCanvas, isPortrait } from '@/lib/art/island';

const WAITS = ['Finding the simplest way in', 'Sketching it out', 'Mixing the paint', 'Writing you a story', 'Nearly there'];

const requests = new Map<string, Promise<string>>();

const requestLesson = (topic: string) => {
  const running = requests.get(topic);
  if (running) return running;
  const request = fetch('/api/lessons', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ topic }) })
    .then(async (response) => {
      if (response.status === 401) return '/login';
      const { id, error } = await response.json();
      if (!response.ok) throw new Error(error);
      return `/learn/${id}`;
    })
    .finally(() => requests.delete(topic));
  requests.set(topic, request);
  return request;
};

export const Growing = ({ topic }: { topic: string }) => {
  const router = useRouter();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [wait, setWait] = useState(0);
  const [failure, setFailure] = useState('');

  const start = useCallback(() => {
    setFailure('');
    setWait(0);
    requestLesson(topic)
      .then((path) => router.replace(path))
      .catch((error: Error) => setFailure(error.message || 'Genie couldn’t finish that lesson. Try again.'));
  }, [topic, router]);

  useEffect(start, [start]);

  useEffect(() => {
    const timer = setInterval(() => setWait((index) => Math.min(index + 1, WAITS.length - 1)), 11000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const family = getComputedStyle(document.body).getPropertyValue('--font-hedvig') || 'serif';
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const drops = createDrops(canvas, innerWidth < 760 ? 1800 : 3000, family);
    let [frame, last] = [0, performance.now()];
    const resize = () => fitCanvas(canvas, canvas.clientWidth, canvas.clientHeight);
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    resize();
    const tick = (now: number) => {
      const { clientWidth: width, clientHeight: height } = canvas;
      const scale = isPortrait(width, height) ? width * 0.27 : Math.min(width * 0.17, height * 0.34);
      drops.draw({ x: width / 2, y: height * 0.44, scale, time: now / 1000, gap: Math.min(0.2, (now - last) / 1000), calm });
      last = now;
      frame = requestAnimationFrame(tick);
    };
    document.fonts.load(`80px ${family}`).finally(() => {
      drops.spell(topic.length > 34 ? `${topic.slice(0, 32).trim()}…` : topic);
      frame = requestAnimationFrame(tick);
    });
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [topic]);

  return (
    <div className="relative h-full">
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" aria-hidden />
      <div className="absolute left-[clamp(16px,4vw,48px)] top-5"><Logo href="/dashboard" /></div>
      <div className="absolute inset-x-0 bottom-[12%] mx-auto max-w-xl px-6 text-center">
        <h1 className="sr-only">Making your lesson on {topic}</h1>
        {failure ? (
          <div role="alert">
            <p className="text-lg">{failure}</p>
            <div className="mt-5 flex flex-wrap justify-center gap-3">
              <button onClick={start} className="btn btn-fill">Try again</button>
              <Link href="/dashboard" className="btn">Back to my island</Link>
            </div>
          </div>
        ) : (
          <div role="status">
            <div key={wait} className="pen animate-in fade-in duration-700">{WAITS[wait]}</div>
            <p className="mt-3 text-muted-foreground">Genie is writing and drawing this just for you. It can take a minute or two, and it’s saved even if you leave.</p>
          </div>
        )}
      </div>
    </div>
  );
};
