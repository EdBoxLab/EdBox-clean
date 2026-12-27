import { clamp, smooth } from './drawing';

type Position = [number, number, number];
type Maker = (index: number) => Position;

const { random, sin, cos, PI, sqrt, floor, cbrt } = Math;
const TAU = PI * 2;
const PAINT = ['#2f7f73', '#86bf62', '#6fb1dd', '#f08672', '#e9b949'];
const FLAT = new Set(['text', 'pendulum', 'heart']);

const SHAPES: Record<string, { match: RegExp; make: Maker }> = {
  leaf: {
    match: /plant|leaf|leaves|photosyn|biolog|tree|flower/i,
    make: (i) => {
      const u = random();
      const side = random() < 0.5 ? -1 : 1;
      if (i % 6 === 0) return [0, 1.15 - 2.5 * u, 0];
      if (i % 4 === 0) {
        const k = floor(random() * 7) / 8 + 0.06;
        const q = random();
        const width = 0.62 * sin(PI * k ** 0.8);
        return [side * width * q * 0.95, 1.05 - 1.9 * k + q * 0.2, 0.25 * (q * width) ** 2];
      }
      const x = (i % 3 === 0 ? 1 : sqrt(random())) * 0.62 * sin(PI * u ** 0.8) * (1 - 0.12 * u) * side;
      return [x, 1.15 - 2 * u, 0.55 * x * x - 0.1];
    },
  },
  helix: {
    match: /dna|gene|cell|chem|heredit/i,
    make: (i) => {
      if (i % 3 === 0) {
        const k = floor(random() * 22) / 11 - 1;
        const q = random() * 2 - 1;
        return [0.55 * cos(k * 5.6) * q, k * 1.35, 0.55 * sin(k * 5.6) * q];
      }
      const u = random() * 2 - 1;
      const angle = u * 5.6 + (i % 2 ? 0 : PI);
      const jitter = () => (random() - 0.5) * 0.09;
      return [0.55 * cos(angle) + jitter(), u * 1.35 + jitter(), 0.55 * sin(angle) + jitter()];
    },
  },
  pendulum: {
    match: /gravity|pendul|physics|force|newton|motion/i,
    make: (i) => {
      if (i % 9 === 0) return [(random() - 0.5) * 1.1, 1.25, (random() - 0.5) * 0.06];
      if (i % 5 === 0) return [0, 1.25 - 1.75 * random(), 0];
      const angle = random() * TAU;
      const z = random() * 2 - 1;
      const r = 0.44 * cbrt(0.55 + 0.45 * random());
      const s = sqrt(1 - z * z);
      return [r * s * cos(angle), r * z - 0.82, r * s * sin(angle)];
    },
  },
  planet: {
    match: /planet|space|saturn|astro|solar|orbit/i,
    make: (i) => {
      const angle = random() * TAU;
      if (i % 5 < 2) {
        const r = 1.05 + 0.62 * random();
        return [r * cos(angle), r * 0.12 * cos(angle), r * sin(angle)];
      }
      const z = random() * 2 - 1;
      const s = sqrt(1 - z * z);
      return [0.72 * s * cos(angle), 0.72 * z, 0.72 * s * sin(angle)];
    },
  },
  heart: {
    match: /heart|blood|anatomy|body|love/i,
    make: () => {
      const angle = random() * TAU;
      const k = 0.72 + 0.28 * random();
      const y = 13 * cos(angle) - 5 * cos(2 * angle) - 2 * cos(3 * angle) - cos(4 * angle);
      return [16 * sin(angle) ** 3 * 0.068 * k, (y + 2) * 0.068 * k, (random() - 0.5) * 0.75 * sqrt(1.1 - k * k)];
    },
  },
  wave: {
    match: /wave|sound|music|sea|ocean|light/i,
    make: () => [random() * 3.6 - 1.8, -0.1, random() * 2 - 1],
  },
  cube: {
    match: /cube|geometr|math|box|shape|volume/i,
    make: (i) => {
      const point: Position = [random() * 2 - 1, random() * 2 - 1, random() * 2 - 1];
      point[i % 3] = Math.sign(point[i % 3]);
      if (i % 2) point[(i + 1) % 3] = Math.sign(point[(i + 1) % 3]);
      return point.map((value) => value * 0.82) as Position;
    },
  },
};

const LOOP = ['leaf', 'helix', 'pendulum', 'planet', 'heart', 'wave'];

const spell = (words: string, family: string): Maker => {
  const canvas = document.createElement('canvas');
  canvas.width = 1000;
  canvas.height = 420;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) return SHAPES.leaf.make;

  const parts = words.trim().split(/\s+/);
  const middle = words.length > 12 && parts.length > 1 ? Math.ceil(parts.length / 2) : parts.length;
  const lines = [parts.slice(0, middle).join(' '), parts.slice(middle).join(' ')].filter(Boolean);
  let size = lines.length > 1 ? 190 : 230;
  do context.font = `400 ${size -= 8}px ${family}`;
  while (lines.some((line) => context.measureText(line).width > 940) && size > 40);
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  lines.forEach((line, i) => context.fillText(line, 500, 210 + (i - (lines.length - 1) / 2) * size * 1.02));

  const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
  const inked: [number, number][] = [];
  for (let y = 0; y < canvas.height; y += 2) {
    for (let x = 0; x < canvas.width; x += 2) {
      if (data[(y * canvas.width + x) * 4 + 3] > 128) inked.push([(x - 500) / 290, (210 - y) / 290]);
    }
  }
  return () => {
    const [x, y] = inked[floor(random() * inked.length)] ?? [0, 0];
    return [x, y, (random() - 0.5) * 0.14];
  };
};

const createBrushes = () => PAINT.map((color) => Array.from({ length: 3 }, () => {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 32;
  const context = canvas.getContext('2d');
  if (!context) return canvas;
  for (let layer = 0; layer < 3; layer++) {
    context.globalAlpha = 0.34;
    context.fillStyle = color;
    context.beginPath();
    for (let i = 0; i <= 14; i++) {
      const angle = i / 14 * TAU;
      const r = (13.5 - layer * 3) * (0.82 + random() * 0.2);
      context.lineTo(16 + r * cos(angle), 16 + r * sin(angle));
    }
    context.fill();
  }
  return canvas;
}));

export interface DropFrame {
  x: number;
  y: number;
  scale: number;
  time: number;
  gap: number;
  fall?: number;
  target?: [number, number];
  drift?: number;
  mouse?: [number, number];
  calm?: boolean;
}

export const createDrops = (canvas: HTMLCanvasElement, count: number, family: string) => {
  const context = canvas.getContext('2d')!;
  const brushes = createBrushes();
  const targets = new Float32Array(count * 3);
  const positions = new Float32Array(count * 3).map(() => (random() - 0.5) * 5);
  const speeds = new Float32Array(count * 3);
  const depths = new Float32Array(count).map(() => random());
  const kinds = new Uint8Array(count).map(() => {
    const r = random();
    return r < 0.42 ? 0 : r < 0.7 ? 1 : r < 0.84 ? 2 : r < 0.94 ? 3 : 4;
  });
  let shape = 'leaf';
  let spin = 0;
  let swing = 0.75;
  let swingSpeed = 0;
  let turn = 0;

  const form = (name: string, maker: Maker) => {
    shape = name;
    swing = 0.75;
    swingSpeed = 0;
    for (let i = 0; i < count; i++) targets.set(maker(i), i * 3);
  };
  form('leaf', SHAPES.leaf.make);

  const clear = () => context.clearRect(0, 0, canvas.clientWidth, canvas.clientHeight);

  const draw = ({ x: centreX, y: centreY, scale, time, gap, fall = 0, target = [0, 0], drift = 1, mouse, calm }: DropFrame) => {
    clear();
    if (fall >= 1) return;
    const step = Math.min(0.033, gap);
    const beats = clamp(Math.round(gap * 60), 1, 8);
    if (!calm) spin += step * 0.3;
    if (shape === 'pendulum') {
      swingSpeed -= 4.2 * sin(swing) * step;
      swing += swingSpeed * step;
    }
    const angle = FLAT.has(shape) ? sin(spin) * 0.35 : shape === 'leaf' ? sin(spin) * 0.8 : spin;
    const [c, s, swingCos, swingSin] = [cos(angle), sin(angle), cos(swing), sin(swing)];

    for (let i = 0; i < count; i++) {
      const j = i * 3;
      let x = targets[j];
      let y = targets[j + 1];
      const z = targets[j + 2];
      if (shape === 'wave') y += 0.24 * sin(x * 3 + time * 2) + 0.1 * sin(z * 4 + x + time * 1.4);
      if (shape === 'pendulum' && y < 1.24) {
        const drop = y - 1.25;
        [x, y] = [x * swingCos - drop * swingSin, 1.25 + x * swingSin + drop * swingCos];
      }
      const goal = [x, y, z];
      for (let axis = 0; axis < 3; axis++) {
        for (let beat = 0; beat < beats; beat++) {
          speeds[j + axis] = (speeds[j + axis] + (goal[axis] - positions[j + axis]) * (0.02 + depths[i] * 0.02)) * 0.82;
          positions[j + axis] += speeds[j + axis];
        }
      }

      const falling = smooth(clamp((fall - depths[i] * 0.45) / 0.55));
      if (falling >= 1) continue;
      const near = 4.6 / (4.6 + positions[j] * s + positions[j + 2] * c);
      let px = centreX + (positions[j] * c - positions[j + 2] * s) * scale * near;
      let py = centreY - positions[j + 1] * scale * near;
      if (mouse && !fall) {
        const [mx, my] = [px - mouse[0], py - mouse[1]];
        const distance = Math.hypot(mx, my);
        if (distance > 0 && distance < 90) {
          px += mx / distance * (1 - distance / 90) * 30;
          py += my / distance * (1 - distance / 90) * 30;
        }
      }
      if (falling) {
        const arc = sin(falling * PI);
        px += (target[0] - px) * falling + sin(falling * 7 + depths[i] * 20) * 46 * arc * drift;
        py += (target[1] - py) * falling * falling - (60 + depths[i] * 90) * arc * drift * 0.5;
      }
      const size = (4 + depths[i] ** 2 * 8) * near * (1 - falling * 0.55) * clamp(scale / 190, 0.62, 1.25);
      context.globalAlpha = Math.min(1, 0.45 + 0.5 * near * near);
      context.drawImage(brushes[kinds[i]][i % 3], px - size / 2, py - size / 2, size, size);
    }
    context.globalAlpha = 1;
  };

  return {
    draw,
    clear,
    next: () => {
      const name = LOOP[++turn % LOOP.length];
      form(name, SHAPES[name].make);
    },
    show: (topic: string) => {
      const match = Object.entries(SHAPES).find(([, { match: test }]) => test.test(topic));
      if (match) form(match[0], match[1].make);
      else form('text', spell(topic.slice(0, 34), family));
    },
    spell: (topic: string) => form('text', spell(topic.slice(0, 34), family)),
  };
};
