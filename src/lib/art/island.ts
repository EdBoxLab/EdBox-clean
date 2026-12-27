export const ISLAND = { width: 1600, height: 900, centre: 1110, count: 60 };

export interface Placement {
  x: number;
  y: number;
  scale: number;
}

export const isPortrait = (width: number, height: number) => width / height < 1.1;

export const placeIsland = (width: number, height: number, portraitShare = 0.6): Placement => {
  if (!isPortrait(width, height)) {
    const scale = Math.max(width / ISLAND.width, height / ISLAND.height);
    return { scale, x: width - ISLAND.width * scale, y: (height - ISLAND.height * scale) / 2 };
  }
  const scale = Math.min(width / 700, height * portraitShare / 830);
  return {
    scale,
    x: Math.max(width / 2 - ISLAND.centre * scale, width - ISLAND.width * scale),
    y: 48 - 20 * scale,
  };
};

export const drawIsland = (context: CanvasRenderingContext2D, image: CanvasImageSource & { width: number; height: number }, width: number, height: number, { x, y, scale }: Placement) => {
  const [w, h] = [ISLAND.width * scale, ISLAND.height * scale];
  if (y > 0) context.drawImage(image, 0, 2, image.width, 1, x, 0, w, y + 1);
  if (y + h < height) context.drawImage(image, 0, image.height - 3, image.width, 1, x, y + h - 1, w, height - y - h + 1);
  context.drawImage(image, x, y, w, h);
};

export const loadIsland = (onLoad: () => void, { from = 0, to = ISLAND.count - 1, size }: { from?: number; to?: number; size: 'lg' | 'sm' }) => {
  const frames: (HTMLImageElement | undefined)[] = [];
  const order = [to, from, ...Array.from({ length: to - from + 1 }, (_, i) => from + i)];
  const queue = [...new Set([...order.slice(0, 2), ...order.filter((i) => i % 4 === 0), ...order])];
  let stopped = false;

  const next = () => {
    const index = queue.shift();
    if (index === undefined || stopped) return;
    const image = new Image();
    image.onload = () => {
      frames[index] = image;
      onLoad();
      next();
    };
    image.onerror = next;
    image.src = `/island/${size}/${String(1 + index * 2).padStart(3, '0')}.webp`;
  };
  for (let i = 0; i < 6; i++) next();

  return {
    at: (position: number) => {
      const wanted = Math.round(position);
      for (let gap = 0; gap < ISLAND.count; gap++) {
        const frame = frames[wanted - gap] ?? frames[wanted + gap];
        if (frame) return frame;
      }
    },
    stop: () => { stopped = true; },
  };
};

export const fitCanvas = (canvas: HTMLCanvasElement, width: number, height: number, limit = 2) => {
  const ratio = Math.min(devicePixelRatio || 1, limit);
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  canvas.getContext('2d')?.setTransform(ratio, 0, 0, ratio, 0, 0);
};
