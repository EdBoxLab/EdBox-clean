const poly = (sides, turn = 0) => (a) => { const s = Math.PI * 2 / sides, t = ((a - turn) % s + s) % s - s / 2; return Math.cos(s / 2) / Math.cos(t); };
const soft = (n) => (a) => (Math.abs(Math.cos(a)) ** n + Math.abs(Math.sin(a)) ** n) ** (-1 / n);
export const SHAPES = {
  box: soft(9),
  round: () => 1.06,
  flower: (a) => .98 + .13 * Math.cos(a * 6),
  arch: (a) => (Math.sin(a) > 0 ? 1.04 : soft(9)(a)),
  leaf: (a) => { const t = Math.cos(2 * (a - Math.PI / 4)); return .9 + .36 * Math.max(0, t) ** 5 + .06 * t; },
  hill: (a) => poly(3, Math.PI / 2)(a) * 1.34 * .82 + .16,
};
const END = -Math.PI * 2 + .62;
export const markPath = (from, to = from, mix = 0, size = 36) => {
  const at = (a) => { const r = size * (from(a) * (1 - mix) + to(a) * mix); return [50 + r * Math.cos(a), 50 - r * Math.sin(a)]; };
  const start = at(Math.PI), ring = [];
  for (let i = 0; i <= 150; i++) ring.push(at(-END * i / 150 * 1));
  return `M${start[0].toFixed(2)} 50L${ring.map((p) => p.map((v) => v.toFixed(2)).join(' ')).join('L')}`;
};
export const mark = (shape, { width = 15, color = 'currentColor' } = {}) =>
  `<svg viewBox="0 0 100 100" fill="none" stroke="${color}" stroke-width="${width}" stroke-linejoin="round" stroke-linecap="round"><path d="${markPath(SHAPES[shape])}"/></svg>`;
export const live = (path, { hold = 1500, move = 900, order = Object.keys(SHAPES) } = {}) => {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches, t0 = performance.now();
  const tick = (now) => {
    const t = (now - t0) / (hold + move), i = Math.floor(t), k = Math.max(0, (t - i) * (hold + move) - hold) / move;
    const ease = k < .5 ? 8 * k ** 4 : 1 - (-2 * k + 2) ** 4 / 2;
    path.setAttribute('d', markPath(SHAPES[order[i % order.length]], SHAPES[order[(i + 1) % order.length]], ease));
    if (!still) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
};
