import type { LessonContent } from '@/lib/lessons/schema';
import { CANVAS } from '@/lib/lessons/schema';
import { createRandom, type Art, type Point, type Stroke, type Wash } from './drawing';
import { arrowHead } from './plant';

export const createLessonArt = ({ drawing, steps }: LessonContent): Art => {
  const random = createRandom(23);
  const jitter = (amount: number) => (random() - 0.5) * amount;
  const parts = steps.length;
  const washes: Wash[] = [];
  const strokes: Stroke[] = [];

  for (let step = 0; step < parts; step++) {
    const marks = drawing.marks.filter((mark) => Math.min(mark.step, parts - 1) === step);
    marks.forEach((mark, index) => {
      const at = (offset: number) => (step + Math.min(0.98, index / marks.length * 0.74 + offset)) / parts;
      const isEllipse = mark.kind === 'ellipse';
      const { x = 0, y = 0, rx = 0, ry = rx } = mark;
      const outline: Point[] = isEllipse
        ? Array.from({ length: 25 }, (_, i) => {
          const angle = i / 24 * Math.PI * 2 - 1.2;
          return [x + rx * Math.cos(angle), y + ry * Math.sin(angle)];
        })
        : (mark.points ?? []) as Point[];
      const sharp = mark.sharp || (mark.kind === 'shape' && outline.length < 6);
      const isClosed = isEllipse || mark.kind === 'shape';
      const wobble = Math.min(3, 1 + outline.length / 12);
      const inked = outline.map(([px, py]): Point => [px + jitter(wobble), py + jitter(wobble)]);
      const area = isClosed ? measure(outline) : null;
      const isBackdrop = !!area && !!mark.fill && area.width * area.height > CANVAS.width * CANVAS.height * 0.3;

      if (area && mark.fill) {
        washes.push({ ...area, outline: { color: mark.fill, points: isEllipse ? outline : closeLoop(outline, sharp), sharp: isEllipse || sharp, opacity: isBackdrop ? 0.6 : 0.94 }, solid: true, from: at(0), to: at(0.2), wobble: isBackdrop ? 16 : 7 });
      }
      if (isBackdrop) return;
      strokes.push({
        points: isClosed && !isEllipse ? closeLoop(inked, sharp) : inked,
        from: at(0.03),
        to: at(0.24),
        width: mark.bold ? 3.4 : isClosed ? 2.3 : 2,
        sharp,
      });
      if (mark.kind === 'arrow') strokes.push({ points: arrowHead(inked), from: at(0.2), to: at(0.26), width: 2 });
    });
  }

  const labels = drawing.labels.map(({ step, text, x, y }) => {
    const width = text.length * 14;
    return { text, x: Math.max(0, Math.min(x, CANVAS.width - width)), y, from: (Math.min(step, parts - 1) + 0.8) / parts, turn: jitter(5) };
  });

  return { ...CANVAS, washes, strokes, labels };
};

const measure = (points: Point[]) => {
  const xs = points.map(([x]) => x);
  const ys = points.map(([, y]) => y);
  const [x, y] = [Math.min(...xs), Math.min(...ys)];
  return { x, y, width: Math.max(8, Math.max(...xs) - x), height: Math.max(8, Math.max(...ys) - y) };
};

const closeLoop = (points: Point[], sharp = false): Point[] => {
  if (sharp) return [...points, points[0]];
  const [first, last] = [points[0], points[points.length - 1]];
  const seam: Point = [(first[0] + last[0]) / 2, (first[1] + last[1]) / 2];
  return [seam, ...points, seam];
};
