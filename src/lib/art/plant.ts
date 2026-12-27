import { createRandom, type Art, type Blob, type Label, type Point, type Stroke, type Wash } from './drawing';

type Tint = [string, number, number, number, number, number];

const GROUND = 560;
const CENTRE = 820;

export const createPlant = (): Art => {
  const random = createRandom(11);
  const jitter = (amount: number) => (random() - 0.5) * amount;
  const washes: Wash[] = [];
  const strokes: Stroke[] = [];
  const labels: Label[] = [];

  const wash = (x: number, y: number, width: number, height: number, tints: Tint[], from: number, to: number, name?: string) => {
    const blobs: Blob[] = tints.map(([color, cx, cy, rx, ry, opacity]) => ({ color, cx, cy, rx, ry, opacity }));
    washes.push({ x, y, width, height, blobs, from, to, name });
  };
  const line = (points: Point[], from: number, to: number, width = 2) => strokes.push({ points, from, to, width });
  const rough = (x0: number, y0: number, x1: number, y1: number, count: number, amount: number): Point[] =>
    Array.from({ length: count + 1 }, (_, i) => [x0 + (x1 - x0) * i / count + jitter(amount), y0 + (y1 - y0) * i / count + jitter(amount)]);

  wash(420, -40, 820, 470, [['#cfe6f6', 50, 42, 50, 40, 0.75], ['#a8d0ec', 74, 26, 28, 22, 0.55], ['#fbe3c4', 24, 60, 30, 24, 0.7]], 0, 0.07);
  wash(330, GROUND - 44, 1000, 340, [['#d9b48f', 50, 50, 52, 36, 0.85], ['#a9714b', 34, 66, 34, 20, 0.55], ['#7d4d3a', 74, 74, 26, 14, 0.5]], 0.06, 0.2);
  wash(CENTRE - 26, GROUND + 44, 56, 46, [['#8a4b2d', 50, 50, 44, 38, 0.95]], 0.13, 0.2);
  wash(CENTRE - 190, 300, 250, 150, [['#9ccb6b', 52, 50, 48, 36, 0.85], ['#3f8d4f', 34, 60, 30, 22, 0.7], ['#f2d95c', 74, 34, 20, 16, 0.7]], 0.42, 0.54);
  wash(CENTRE - 20, 215, 260, 160, [['#86bf62', 48, 50, 48, 36, 0.85], ['#2f7d5a', 68, 62, 28, 20, 0.7], ['#e9dc6a', 26, 34, 20, 16, 0.7]], 0.46, 0.58);
  wash(CENTRE - 150, 120, 230, 150, [['#a7d275', 50, 50, 46, 36, 0.8], ['#4d9c5b', 62, 64, 26, 20, 0.65]], 0.52, 0.62);
  wash(1040, 36, 180, 180, [['#ffc93d', 50, 50, 42, 42, 0.9], ['#ff8f3f', 60, 62, 24, 22, 0.6]], 0.36, 0.46, 'sun');
  wash(CENTRE - 70, GROUND + 70, 150, 190, [['#6fb1dd', 50, 50, 30, 44, 0.55]], 0.26, 0.36, 'water');

  line(rough(400, GROUND + 6, 1240, GROUND - 4, 26, 9), 0.05, 0.14, 2.4);
  for (let i = 0; i < 26; i++) {
    const x = 430 + random() * 780;
    const y = GROUND + 40 + random() * 190;
    line(rough(x, y, x + 8 + random() * 22, y + jitter(8), 3, 3), 0.1 + random() * 0.08, 0.2, 1.3);
  }
  line(Array.from({ length: 22 }, (_, i): Point => {
    const angle = i / 20 * Math.PI * 2 - 1;
    return [CENTRE + 22 * Math.cos(angle) + jitter(2), GROUND + 66 + 16 * Math.sin(angle) + jitter(2)];
  }), 0.13, 0.19, 2.4);

  const root = (startX: number, startY: number, angle: number, length: number, depth: number, from: number) => {
    const points: Point[] = [[startX, startY]];
    let [x, y, heading] = [startX, startY, angle];
    for (let i = 0; i < 9; i++) {
      heading += jitter(0.55) + (Math.PI / 2 - heading) * 0.07;
      x += Math.cos(heading) * length / 9;
      y += Math.sin(heading) * length / 9;
      points.push([x, y]);
      if (depth < 3 && i > 1 && random() < 0.42) {
        root(x, y, heading + (random() < 0.5 ? -1 : 1) * (0.5 + random() * 0.6), length * 0.5, depth + 1, from + i * 0.006);
      }
    }
    line(points, from, from + 0.07, Math.max(0.8, 3 - depth * 0.8));
  };
  root(CENTRE, GROUND + 82, Math.PI / 2, 150, 0, 0.2);
  root(CENTRE - 8, GROUND + 78, 2.2, 120, 1, 0.22);
  root(CENTRE + 8, GROUND + 78, 0.9, 120, 1, 0.22);

  const stem = Array.from({ length: 18 }, (_, i): Point => [CENTRE + Math.sin(i / 17 * 3) * 22, GROUND + 50 - i / 17 * 486]);
  line(stem, 0.28, 0.46, 3.4);
  line(stem.map(([x, y]): Point => [x + 7 + jitter(1), y + 4]), 0.3, 0.47, 1.8);

  const leaf = (baseX: number, baseY: number, tipX: number, tipY: number, bulge: number, from: number) => {
    const [dx, dy] = [tipX - baseX, tipY - baseY];
    const length = Math.hypot(dx, dy);
    const [nx, ny] = [-dy / length, dx / length];
    const at = (t: number, offset: number): Point => [baseX + dx * t + nx * offset, baseY + dy * t + ny * offset];
    const breadth = (t: number) => Math.sin(Math.PI * t ** 0.8) * bulge;
    const edge = (side: number) => Array.from({ length: 15 }, (_, i): Point => {
      const [x, y] = at(i / 14, breadth(i / 14) * side);
      return [x + jitter(2), y + jitter(2)];
    });
    line(edge(1), from, from + 0.05, 2.3);
    line(edge(-1), from + 0.02, from + 0.07, 2.3);
    line(rough(baseX, baseY, tipX, tipY, 8, 2), from + 0.04, from + 0.08, 1.7);
    for (let i = 2; i < 7; i++) {
      const t = i / 8.5;
      for (const side of [1, -1]) {
        line([at(t, 0), at(t + 0.08, breadth(t) * 0.4 * side), at(t + 0.13, breadth(t) * 0.8 * side)], from + 0.06, from + 0.1, 1.1);
      }
    }
  };
  leaf(CENTRE + 20, 430, CENTRE - 180, 340, 56, 0.4);
  leaf(CENTRE + 22, 350, CENTRE + 226, 266, 60, 0.44);
  leaf(CENTRE + 10, 220, CENTRE - 138, 158, 54, 0.5);
  leaf(CENTRE + 4, 130, CENTRE + 70, 24, 34, 0.54);

  for (let i = 0; i < 13; i++) {
    const angle = i / 13 * Math.PI * 2 + jitter(0.1);
    const reach = 112 + random() * 18;
    line(rough(1130 + 92 * Math.cos(angle), 126 + 92 * Math.sin(angle), 1130 + reach * Math.cos(angle), 126 + reach * Math.sin(angle), 3, 2), 0.42, 0.47, 2);
  }

  for (const [from, points] of [
    [0.6, [[1066, 222], [1040, 244], [1010, 256], [976, 262]]],
    [0.63, [[500, 286], [536, 292], [570, 308], [604, 332]]],
    [0.3, [[912, 690], [878, 672], [858, 650], [846, 622]]],
    [0.68, [[700, 150], [668, 126], [640, 104], [596, 92]]],
  ] as [number, Point[]][]) {
    line(points, from, from + 0.05, 2);
    line(arrowHead(points), from + 0.045, from + 0.06, 2);
  }

  labels.push(
    { text: 'water goes up', x: 918, y: 680, from: 0.32, width: 220, turn: -4 },
    { text: 'light in', x: 1050, y: 232, from: 0.62, width: 160, turn: 5 },
    { text: 'air in', x: 430, y: 262, from: 0.65, width: 160, turn: -5 },
    { text: 'oxygen out\n(that’s your breath)', x: 430, y: 58, from: 0.7, width: 200, turn: -3 },
  );

  return { width: 1280, height: 800, washes, strokes, labels };
};

export const arrowHead = (points: Point[], size = 14): Point[] => {
  const [x, y] = points[points.length - 1];
  const [px, py] = points[Math.max(0, points.length - 3)];
  const angle = Math.atan2(y - py, x - px);
  return [-0.5, 0, 0.5].map((turn): Point => turn
    ? [x - size * Math.cos(angle + turn), y - size * Math.sin(angle + turn)]
    : [x, y]);
};
