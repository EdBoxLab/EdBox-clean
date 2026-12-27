'use client';

import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { clamp, createDrawing, smooth, span } from '@/lib/art/drawing';
import { createDrops } from '@/lib/art/drops';
import { drawIsland, fitCanvas, ISLAND, isPortrait, loadIsland, placeIsland } from '@/lib/art/island';
import { createPlant } from '@/lib/art/plant';
import { saveFirstQuestion } from '@/lib/first-question';
import styles from './story.module.css';

const SEED = [820, 626];
const TIMES = { fall: [0.045, 0.13], drawn: [0.075, 0.5], thirst: [0.585, 0.63, 0.65, 0.69], open: [0.7, 0.78], grow: [0.76, 0.95] } as const;

const ragged = Array.from({ length: 120 }, (_, i) => {
  const a = i / 120 * Math.PI * 2;
  return 1 + 0.06 * Math.sin(a * 3 + 1) + 0.045 * Math.sin(a * 5 + 2) + 0.022 * Math.sin(a * 11) + 0.01 * Math.sin(a * 19 + 4);
});

const traceBlot = (context: CanvasRenderingContext2D, x: number, y: number, radius: number, phase: number) => {
  const at = (i: number) => {
    const angle = i % 120 / 120 * Math.PI * 2;
    const r = radius * (ragged[i % 120] + 0.016 * Math.sin(angle * 4 + phase));
    return [x + r * Math.cos(angle), y + r * Math.sin(angle)];
  };
  context.beginPath();
  for (let i = 0; i <= 120; i++) {
    const [px, py] = at(i);
    const [qx, qy] = at(i + 1);
    context.quadraticCurveTo(px, py, (px + qx) / 2, (py + qy) / 2);
  }
  context.closePath();
};

const placeScene = (width: number, height: number) => {
  if (isPortrait(width, height)) {
    const scale = Math.min(width / 860, height * 0.5 / 800);
    return { scale, x: width / 2 - 835 * scale, y: 54 };
  }
  const scale = Math.min(width / 1280, height / 800);
  return { scale, x: (width - 1280 * scale) * 0.62 + 60 * scale, y: (height - 800 * scale) / 2 };
};

const startStory = (stage: HTMLElement) => {
  const find = <T extends Element>(name: string) => stage.querySelector<T>(`[data-layer=${name}]`)!;
  const [scene, dropsCanvas, islandCanvas] = [find<HTMLElement>('scene'), find<HTMLCanvasElement>('drops'), find<HTMLCanvasElement>('island')];
  const track = stage.parentElement!;
  const captions = [...stage.querySelectorAll<HTMLElement>('[data-from]')];
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const family = getComputedStyle(document.body).getPropertyValue('--font-hedvig') || 'serif';
  const drawing = createDrawing(scene, createPlant());
  const drops = createDrops(dropsCanvas, innerWidth < 760 ? 1700 : 3000, family);
  const context = islandCanvas.getContext('2d')!;
  const blot = document.createElement('canvas');
  const blotContext = blot.getContext('2d')!;
  let [width, height, shown, painted, last, frame] = [0, 0, 0, -1, performance.now(), 0];
  let place = placeScene(1, 1);
  let mouse: [number, number] = [-999, -999];
  let isAsked = false;

  const island = loadIsland(() => { painted = -1; }, { from: 1, size: Math.min(innerWidth, innerHeight) < 760 ? 'sm' : 'lg' });

  const resize = () => {
    [width, height] = [stage.clientWidth, stage.clientHeight];
    place = placeScene(width, height);
    fitCanvas(dropsCanvas, width, height);
    fitCanvas(islandCanvas, width, height, 1.5);
    fitCanvas(blot, width, height, 1);
    scene.style.setProperty('--pen', isPortrait(width, height) ? '2.7rem' : '1.95rem');
    scene.style.transform = `translate(${place.x}px,${place.y}px) scale(${place.scale})`;
    painted = -1;
  };

  const seedPoint = (): [number, number] => [place.x + SEED[0] * place.scale, place.y + SEED[1] * place.scale];

  const paintIsland = (progress: number) => {
    const open = span(progress, ...TIMES.open);
    context.clearRect(0, 0, width, height);
    if (!open) return;
    const image = island.at(1 + span(progress, ...TIMES.grow) * (ISLAND.count - 2));
    if (!image) return;
    drawIsland(context, image, width, height, placeIsland(width, height));
    if (open >= 1) return;

    const [x, y] = seedPoint();
    const radius = Math.hypot(Math.max(x, width - x), Math.max(y, height - y)) * 1.2 * smooth(open);
    blotContext.clearRect(0, 0, width, height);
    for (const [size, opacity] of [[1, 0.25], [0.985, 0.3], [0.965, 0.45], [0.94, 1]]) {
      blotContext.globalAlpha = opacity;
      traceBlot(blotContext, x, y, radius * size, open * 3 + size * 20);
      blotContext.fill();
    }
    context.globalCompositeOperation = 'destination-in';
    context.drawImage(blot, 0, 0, width, height);
    context.globalCompositeOperation = 'source-over';
  };

  const paint = (progress: number) => {
    const [dryFrom, dryTo, wetFrom, wetTo] = TIMES.thirst;
    const thirst = smooth(span(progress, dryFrom, dryTo)) * (1 - smooth(span(progress, wetFrom, wetTo)));
    drawing.paint(span(progress, ...TIMES.drawn) * 0.8 - thirst * 0.27);
    scene.style.filter = thirst ? `saturate(${1 - thirst * 0.75})` : '';
    scene.style.visibility = progress > TIMES.open[1] ? 'hidden' : 'visible';
    const water = drawing.part('water');
    if (water) water.style.scale = String(1 - thirst * 0.85);
    paintIsland(progress);
    for (const caption of captions) {
      const enter = span(progress, Number(caption.dataset.from), Number(caption.dataset.from) + 0.016);
      const opacity = enter * (1 - span(progress, Number(caption.dataset.to) - 0.012, Number(caption.dataset.to)));
      caption.style.opacity = String(opacity);
      caption.style.visibility = opacity > 0.01 ? 'visible' : 'hidden';
      caption.style.transform = `translateY(calc(var(--shift) + ${(1 - enter) * 22}px))`;
    }
  };

  const tick = (now: number) => {
    frame = requestAnimationFrame(tick);
    const gap = Math.min(0.2, (now - last) / 1000);
    last = now;
    const { top, height: length } = track.getBoundingClientRect();
    const goal = clamp(-top / (length - innerHeight));
    shown = calm || Math.abs(goal - shown) < 0.0001 ? goal : shown + (goal - shown) * (1 - Math.exp(-gap * 7));

    const fall = span(shown, ...TIMES.fall);
    if (fall < 1) {
      const portrait = isPortrait(width, height);
      drops.draw({
        x: portrait ? width / 2 : width * 0.72,
        y: portrait ? height * 0.27 : height * 0.48,
        scale: portrait ? Math.min(width * 0.29, height * 0.165) : Math.min(width * 0.2, height * 0.28),
        time: now / 1000, gap, fall, target: seedPoint(), drift: place.scale, mouse, calm,
      });
    } else if (painted < TIMES.fall[1]) drops.clear();

    if (shown !== painted) {
      painted = shown;
      paint(shown);
    }
  };

  const onMove = (event: PointerEvent) => { mouse = [event.clientX, event.clientY]; };
  const cycle = setInterval(() => { if (!isAsked && !document.hidden && shown < 0.02) drops.next(); }, 4600);
  const observer = new ResizeObserver(resize);
  observer.observe(stage);
  addEventListener('pointermove', onMove);
  resize();
  document.fonts.load(`80px ${family}`).finally(() => { last = performance.now(); frame = requestAnimationFrame(tick); });

  return {
    show: (topic: string) => {
      isAsked = true;
      drops.show(topic);
    },
    stop: () => {
      cancelAnimationFrame(frame);
      clearInterval(cycle);
      observer.disconnect();
      removeEventListener('pointermove', onMove);
      island.stop();
      drawing.remove();
    },
  };
};

const Caption = ({ from, to = 3, kind = '', children }: { from: number; to?: number; kind?: string; children: ReactNode }) => (
  <div className={`${styles.caption} ${styles[kind] ?? ''}`} data-from={from} data-to={to}>{children}</div>
);

export const Story = ({ ending }: { ending?: ReactNode }) => {
  const stageRef = useRef<HTMLDivElement>(null);
  const storyRef = useRef<ReturnType<typeof startStory> | null>(null);
  const [question, setQuestion] = useState('');
  const router = useRouter();

  useEffect(() => {
    if (!stageRef.current) return;
    const story = startStory(stageRef.current);
    storyRef.current = story;
    return () => story.stop();
  }, []);

  const show = (event: FormEvent) => {
    event.preventDefault();
    if (question.trim()) storyRef.current?.show(question.trim());
  };

  const begin = (event: FormEvent) => {
    event.preventDefault();
    saveFirstQuestion(question);
    router.push('/signup');
  };

  return (
    <div className={styles.track}>
      <div ref={stageRef} className={styles.stage}>
        <div data-layer="scene" className={styles.scene} aria-hidden />
        <canvas data-layer="drops" className={`${styles.layer} ${styles.drops}`} aria-hidden />
        <canvas data-layer="island" className={styles.layer} role="img" aria-label="An island where trees and a small house grow as you scroll" />

        <Caption from={-1} to={0.05} kind="ask">
          <h1>What do you want to understand?</h1>
          <form onSubmit={show} className={`askbox ${styles.form}`}>
            <input value={question} onChange={(event) => setQuestion(event.target.value)} aria-label="What do you want to understand?" placeholder="Gravity, DNA, your name" />
            <button className="btn btn-fill">Show me</button>
          </form>
          <div className="pen mt-5 -rotate-2">Then scroll, and plant it.</div>
        </Caption>

        <Caption from={0.145} to={0.215} kind="lesson"><h2>Every plant starts with a problem. It can’t go and find lunch.</h2></Caption>
        <Caption from={0.225} to={0.29} kind="lesson"><h2>So it builds a straw.</h2></Caption>
        <Caption from={0.3} to={0.395} kind="lesson"><h2>Then it opens its hands to the light.</h2></Caption>
        <Caption from={0.415} to={0.5} kind="lesson"><h2>Water, air and light. That’s the whole recipe.</h2></Caption>
        <Caption from={0.51} to={0.578} kind="lesson">
          <h2>Didn’t click? Say so.</h2>
          <p className={styles.hard}>Chloroplasts convert light energy into glucose.</p>
          <div className="pen mt-3">A leaf is a tiny kitchen. The sun is the stove.</div>
        </Caption>
        <Caption from={0.588} to={0.7} kind="lesson">
          <h2>Or take over.</h2>
          <p>Turn the water off and see what happens. Now give it back.</p>
        </Caption>

        <Caption from={0.785} to={0.845}>
          <h2>And now it’s yours.</h2>
          <p>What you understand doesn’t disappear when you close the page. It takes root here.</p>
        </Caption>
        <Caption from={0.86} to={0.925}>
          <h2>Every subject grows its own tree.</h2>
          <p>Leave one too long and it gets thirsty. Two minutes of remembering brings it back.</p>
        </Caption>
        <Caption from={0.94} kind="last">
          <h2>Nobody else’s island looks like yours.</h2>
          {ending ?? (
            <form onSubmit={begin} className={`askbox ${styles.form}`}>
              <input value={question} onChange={(event) => setQuestion(event.target.value)} aria-label="Ask your first question" placeholder="Ask your first question" />
              <button className="btn btn-fill">Plant it</button>
            </form>
          )}
        </Caption>
      </div>
    </div>
  );
};
