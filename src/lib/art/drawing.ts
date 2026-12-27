export type Point = [number, number];

export interface Blob {
  color: string;
  cx: number;
  cy: number;
  rx: number;
  ry: number;
  opacity: number;
}

export interface Wash {
  x: number;
  y: number;
  width: number;
  height: number;
  blobs?: Blob[];
  outline?: { color: string; points: Point[]; sharp?: boolean; opacity?: number };
  from: number;
  to: number;
  wobble?: number;
  solid?: boolean;
  name?: string;
}

export interface Stroke {
  points: Point[];
  from: number;
  to: number;
  width?: number;
  sharp?: boolean;
}

export interface Label {
  text: string;
  x: number;
  y: number;
  from: number;
  width?: number;
  turn?: number;
}

export interface Art {
  width: number;
  height: number;
  washes: Wash[];
  strokes: Stroke[];
  labels: Label[];
}

export interface Drawing {
  paint: (progress: number) => void;
  part: (name: string) => HTMLElement | undefined;
  remove: () => void;
}

const SVG = 'http://www.w3.org/2000/svg';
const INK = '#123f3b';

export const clamp = (value: number, min = 0, max = 1) => Math.max(min, Math.min(max, value));
export const span = (value: number, from: number, to: number) => clamp((value - from) / (to - from));
export const smooth = (t: number) => t * t * (3 - 2 * t);
const easeOut = (t: number) => 1 - (1 - t) ** 3;

export const createRandom = (seed: number) => {
  let state = seed;
  return () => (state = (state * 16807) % 2147483647) / 2147483647;
};

const curve = (points: Point[], sharp = false) => {
  const at = ([x, y]: Point) => `${x.toFixed(1)} ${y.toFixed(1)}`;
  if (sharp || points.length < 3) return `M${points.map(at).join('L')}`;
  let path = `M${at(points[0])}`;
  for (let i = 1; i < points.length - 1; i++) {
    const middle: Point = [(points[i][0] + points[i + 1][0]) / 2, (points[i][1] + points[i + 1][1]) / 2];
    path += `Q${at(points[i])} ${at(middle)}`;
  }
  return `${path}L${at(points[points.length - 1])}`;
};

export const paintUrl = (wash: Wash, index: number) => `data:image/svg+xml,${encodeURIComponent(watercolour(wash, index))}`;

const watercolour = ({ blobs = [], outline, x, y, width, height, wobble = 24 }: Wash, index: number) => {
  const shapes = outline
    ? `<path fill="${outline.color}" opacity="${outline.opacity ?? 0.8}" d="${curve(outline.points.map(([px, py]) => [(px - x) / width * 100, (py - y) / height * 100]), outline.sharp)}Z"/>`
    : blobs.map(({ color, cx, cy, rx, ry, opacity }) => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${color}" opacity="${opacity}"/>`).join('');
  return `<svg xmlns="${SVG}" viewBox="-20 -20 140 140" width="${width * 1.4}" height="${height * 1.4}" preserveAspectRatio="none"><filter id="w" x="-30%" y="-30%" width="160%" height="160%"><feTurbulence type="fractalNoise" baseFrequency=".035" numOctaves="2" seed="${index * 7 + 3}" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="${wobble}" xChannelSelector="R" yChannelSelector="G" result="d"/><feMorphology in="d" operator="erode" radius=".7" result="e"/><feComposite in="d" in2="e" operator="out" result="edge"/><feGaussianBlur in="edge" stdDeviation=".5" result="rim"/><feComponentTransfer in="rim" result="soft"><feFuncA type="linear" slope=".35"/></feComponentTransfer><feMerge><feMergeNode in="d"/><feMergeNode in="soft"/></feMerge></filter><g filter="url(#w)">${shapes}</g></svg>`;
};

const paintWash = (wash: Wash, index: number) => {
  const { x, y, width, height } = wash;
  const node = document.createElement('canvas');
  const image = new Image();
  node.width = Math.min(2400, width * 2.1);
  node.height = Math.min(2400, height * 2.1);
  node.style.cssText = `position:absolute;left:${x - width * 0.2}px;top:${y - height * 0.2}px;width:${width * 1.4}px;height:${height * 1.4}px;mix-blend-mode:${wash.solid ? 'normal' : 'multiply'};opacity:0`;
  image.onload = () => node.getContext('2d')?.drawImage(image, 0, 0, node.width, node.height);
  image.src = paintUrl(wash, index);
  return node;
};

export const createDrawing = (host: HTMLElement, art: Art): Drawing => {
  const ink = document.createElementNS(SVG, 'svg');
  ink.setAttribute('viewBox', `0 0 ${art.width} ${art.height}`);
  ink.style.cssText = `position:absolute;inset:0;width:100%;height:100%;overflow:visible;fill:none;stroke:${INK};stroke-linecap:round;stroke-linejoin:round`;

  const washes = art.washes.map((wash, index) => ({ wash, node: paintWash(wash, index), shown: -1 }));
  const strokes = art.strokes.map((stroke) => {
    const node = document.createElementNS(SVG, 'path');
    node.setAttribute('d', curve(stroke.points, stroke.sharp));
    node.setAttribute('pathLength', '1');
    node.setAttribute('stroke-width', String(stroke.width ?? 2));
    node.style.strokeDasharray = '1 1.01';
    ink.append(node);
    return { stroke, node, shown: -1 };
  });
  const labels = art.labels.map((label) => {
    const node = document.createElement('span');
    node.textContent = label.text;
    node.className = 'pen';
    node.style.cssText = `position:absolute;left:${label.x}px;top:${label.y}px;width:${label.width ? `${label.width}px` : 'max-content'};rotate:${label.turn ?? 0}deg;white-space:pre-line;opacity:0`;
    return { label, node, shown: -1 };
  });

  host.append(...washes.map(({ node }) => node), ink, ...labels.map(({ node }) => node));

  const paint = (progress: number) => {
    for (const item of washes) {
      const t = easeOut(span(progress, item.wash.from - 0.0001, item.wash.to));
      if (item.shown === t) continue;
      item.shown = t;
      item.node.style.opacity = String(Math.min(1, t * 1.6));
      item.node.style.maskImage = t >= 1 ? 'none' : `radial-gradient(circle at 50% 55%,#000 ${t * 88 - 22}%,transparent ${t * 88}%)`;
    }
    for (const item of strokes) {
      const t = span(progress, item.stroke.from, item.stroke.to);
      if (item.shown === t) continue;
      item.shown = t;
      item.node.style.strokeDashoffset = String(1 - t);
      item.node.style.opacity = t ? '1' : '0';
    }
    for (const item of labels) {
      const t = span(progress, item.label.from, item.label.from + 0.03);
      if (item.shown === t) continue;
      item.shown = t;
      item.node.style.opacity = String(t);
    }
  };

  return {
    paint,
    part: (name) => washes.find(({ wash }) => wash.name === name)?.node,
    remove: () => host.replaceChildren(),
  };
};
