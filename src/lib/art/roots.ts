import { createRandom } from './drawing';

export interface Root {
  path: string;
  width: number;
  from: number;
}

export const ROOTS = { width: 1440, height: 1000 };

export const createRoots = (): Root[] => {
  const random = createRandom(29);
  const jitter = (amount: number) => (random() - 0.5) * amount;
  const roots: Root[] = [];

  const grow = (startX: number, startY: number, angle: number, length: number, depth: number, from: number) => {
    const steps = 12;
    let [x, y, heading] = [startX, startY, angle];
    let path = `M${x.toFixed(0)} ${y.toFixed(0)}`;
    for (let i = 1; i <= steps; i++) {
      heading += jitter(0.62) + (Math.PI / 2 - heading) * 0.08;
      const [px, py] = [x, y];
      x += Math.cos(heading) * length / steps;
      y += Math.sin(heading) * length / steps;
      path += `Q${(px + jitter(16)).toFixed(0)} ${(py + jitter(10)).toFixed(0)} ${((px + x) / 2).toFixed(0)} ${((py + y) / 2).toFixed(0)}`;
      if (depth < 3 && i > 2 && random() < 0.4) {
        grow(x, y, heading + (random() < 0.5 ? -1 : 1) * (0.5 + random() * 0.7), length * (0.34 + random() * 0.2), depth + 1, from + i / steps * 0.42);
      }
    }
    roots.push({ path, width: Math.max(1.6, 11 - depth * 3.4), from: Math.min(0.72, from) });
  };

  grow(150, -10, 1.7, 760, 0, 0);
  grow(520, -10, 1.35, 560, 1, 0.08);
  grow(930, -10, 1.75, 640, 1, 0.04);
  grow(1290, -10, 1.45, 840, 0, 0.02);
  return roots;
};
