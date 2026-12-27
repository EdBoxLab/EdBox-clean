import * as React from 'react';

const { createContext, useContext, useEffect, useId, useMemo, useRef, useState } = React;
const INK = '#123f3b';
export const COLOURS = { ink: INK, leaf: '#8cc25d', green: '#2f7f73', sky: '#6fb1dd', sun: '#ffc93d', coral: '#f08672', earth: '#d9b48f', plum: '#a58fca', paper: '#f6e3d2', mist: '#dfe9e2', white: '#ffffff' };
const colour = (name) => COLOURS[name] ?? name;
const number = (value, fallback = 0) => Number.isFinite(Number(value)) ? Number(value) : fallback;
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

const Size = createContext({ width: 800, height: 460 });

const random = (seed) => {
  let state = (seed * 7919 + 13) % 2147483647 || 1;
  return () => (state = (state * 16807) % 2147483647) / 2147483647;
};

const at = ([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`;
const soften = (points, closed) => {
  if (points.length < 3) return `M${points.map(at).join('L')}`;
  const middle = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  if (closed) {
    const loop = [...points, points[0], points[1]];
    let path = `M${at(middle(points[0], points[1]))}`;
    for (let i = 1; i <= points.length; i++) path += `Q${at(loop[i])} ${at(middle(loop[i], loop[i + 1]))}`;
    return `${path}Z`;
  }
  let path = `M${at(points[0])}`;
  for (let i = 1; i < points.length - 1; i++) path += `Q${at(points[i])} ${at(middle(points[i], points[i + 1]))}`;
  return `${path}L${at(points.at(-1))}`;
};
const straight = (points, closed) => `M${points.map(at).join('L')}${closed ? 'Z' : ''}`;
const clean = (points) => (Array.isArray(points) ? points : []).filter((p) => Array.isArray(p) && p.length > 1).map(([x, y]) => [number(x), number(y)]);

const usePhone = () => {
  const [is, set] = useState(innerWidth < 560);
  useEffect(() => {
    const update = () => set(innerWidth < 560);
    addEventListener('resize', update);
    return () => removeEventListener('resize', update);
  }, []);
  return is;
};

export const Activity = ({ picture, say, children }) => (
  <main className="kit">
    {picture}
    {say && <p className="kit-say" role="status">{say}</p>}
    {children && <div className="kit-controls">{children}</div>}
  </main>
);

export const Stage = ({ width = 800, height = 460, color = 'mist', label = 'A picture that changes as you play', children }) => {
  const backdrop = useMemo(() => {
    const next = random(width + height);
    const points = Array.from({ length: 18 }, (_, i) => {
      const angle = i / 18 * Math.PI * 2;
      const [c, s] = [Math.cos(angle), Math.sin(angle)];
      const square = Math.max(Math.abs(c), Math.abs(s)) ** -0.82;
      return [width / 2 + c * square * width * (0.49 + next() * 0.035), height / 2 + s * square * height * (0.49 + next() * 0.045)];
    });
    return soften(points, true);
  }, [width, height]);
  return (
    <Size.Provider value={{ width, height }}>
      <svg className="kit-stage" viewBox={`0 0 ${width} ${height}`} role="img" aria-label={label}>
        {color !== 'none' && <path d={backdrop} fill={colour(color)} />}
        {children}
      </svg>
    </Size.Provider>
  );
};

const Painted = ({ path, color, ink = true, bold = false, opacity = 1, onClick }) => (
  <g opacity={number(opacity, 1)} onClick={onClick} style={onClick && { cursor: 'pointer' }}>
    {color && color !== 'none' && <path d={path} fill={colour(color)} transform={ink ? 'translate(-3 3)' : undefined} />}
    {ink && <path d={path} fill="none" stroke={ink === true ? INK : colour(ink)} strokeWidth={bold ? 4.5 : 3} strokeLinecap="round" strokeLinejoin="round" />}
  </g>
);

export const Oval = ({ x, y, rx = 40, ry = rx, ...paint }) => {
  const [cx, cy, a, b] = [number(x), number(y), Math.max(0, number(rx)), Math.max(0, number(ry))];
  const path = useMemo(() => {
    const next = random(17);
    return Array.from({ length: 14 }, (_, i) => [Math.cos(i / 14 * Math.PI * 2) * (1.012 + next() * 0.035), Math.sin(i / 14 * Math.PI * 2) * (1.012 + next() * 0.035)]);
  }, []);
  return <Painted {...paint} path={soften(path.map(([px, py]) => [cx + px * a, cy + py * b]), true)} />;
};

export const Circle = ({ r = 40, ...rest }) => <Oval {...rest} rx={r} ry={r} />;

export const Shape = ({ points, sharp = false, ...paint }) => {
  const list = clean(points);
  return list.length > 2 ? <Painted {...paint} path={sharp ? straight(list, true) : soften(list, true)} /> : null;
};

export const Box = ({ x, y, width = 80, height = 60, round = 12, ...paint }) => {
  const [l, t, w, h] = [number(x), number(y), Math.max(0, number(width)), Math.max(0, number(height))];
  const r = Math.min(number(round), w / 2, h / 2);
  const path = `M${l + r} ${t + 1}L${l + w - r} ${t}Q${l + w} ${t} ${l + w} ${t + r}L${l + w - 1} ${t + h - r}Q${l + w} ${t + h} ${l + w - r} ${t + h}L${l + r} ${t + h - 1}Q${l} ${t + h} ${l} ${t + h - r}L${l + 1} ${t + r}Q${l} ${t} ${l + r} ${t + 1}Z`;
  return <Painted {...paint} path={path} />;
};

export const Line = ({ points, from, to, sharp = false, color = 'ink', width = 3, opacity = 1 }) => {
  const list = clean(points ?? [from, to]);
  return list.length > 1 ? <path d={sharp ? straight(list) : soften(list)} fill="none" stroke={colour(color)} strokeWidth={number(width, 3)} strokeLinecap="round" strokeLinejoin="round" opacity={number(opacity, 1)} /> : null;
};

export const Arrow = ({ points, from, to, color = 'ink', width = 3.5, opacity = 1 }) => {
  const list = clean(points ?? [from, to]);
  if (list.length < 2) return null;
  const [x, y] = list.at(-1);
  const [px, py] = list.at(-2);
  const length = Math.hypot(x - px, y - py);
  if (list.length === 2 && length < 4) return null;
  const angle = Math.atan2(y - py, x - px);
  const size = 9 + number(width, 3.5) * 2.4;
  const wing = (turn) => [x - size * Math.cos(angle + turn), y - size * Math.sin(angle + turn)];
  return <g><Line points={list} color={color} width={width} opacity={opacity} /><Line sharp points={[wing(-0.5), [x, y], wing(0.5)]} color={color} width={width} opacity={opacity} /></g>;
};

export const Word = ({ x, y, size = 30, align = 'middle', color = 'ink', plain = false, children }) => {
  const isPhone = usePhone();
  const { width } = useContext(Size);
  const shown = number(size, 30) * (isPhone && width > 520 ? 1.4 : 1);
  return <text x={number(x)} y={number(y)} fontSize={plain ? shown * 0.8 : shown} textAnchor={{ left: 'start', center: 'middle', right: 'end' }[align] ?? align} fill={colour(color)} style={plain ? { fontFamily: 'Onest', fontWeight: 600 } : undefined}>{children}</text>;
};

export const Group = ({ x = 0, y = 0, turn = 0, scale = 1, opacity = 1, children }) => (
  <g transform={`translate(${number(x)} ${number(y)}) rotate(${number(turn)}) scale(${number(scale, 1)})`} opacity={number(opacity, 1)}>{children}</g>
);

export const useClock = (running = true, speed = 1) => {
  const [time, setTime] = useState(0);
  const rate = useRef(speed);
  rate.current = number(speed, 1);
  useEffect(() => {
    if (!running) return;
    let last = performance.now();
    let frame = requestAnimationFrame(function tick(now) {
      const gap = Math.max(0, Math.min(0.05, (now - last) / 1000));
      last = now;
      setTime((value) => value + gap * rate.current * (still ? 0.25 : 1));
      frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [running]);
  return time;
};

export const Particles = ({ count = 20, x = 0, y = 0, width = 300, height = 200, speed = 1, size = 9, color = 'sky', ink = true }) => {
  const total = Math.max(0, Math.min(120, Math.round(number(count))));
  const pace = Math.max(0, number(speed, 1));
  const time = useClock(pace > 0, pace);
  const seeds = useMemo(() => {
    const next = random(41);
    return Array.from({ length: 120 }, () => [next(), next(), 0.35 + next(), 0.35 + next(), next() < 0.5 ? -1 : 1, next() < 0.5 ? -1 : 1]);
  }, []);
  const bounce = (value) => 1 - Math.abs(((value % 2) + 2) % 2 - 1);
  const list = Array.isArray(color) ? color : [color];
  return seeds.slice(0, total).map(([sx, sy, vx, vy, dx, dy], i) => {
    const [px, py] = [number(x) + size + bounce(sx * 2 + dx * vx * time * 0.32) * (number(width) - 2 * size), number(y) + size + bounce(sy * 2 + dy * vy * time * 0.4) * (number(height) - 2 * size)];
    return <circle key={i} cx={px} cy={py} r={size} fill={colour(list[i % list.length])} stroke={ink ? INK : 'none'} strokeWidth="2.4" />;
  });
};

export const Graph = ({ x = 40, y = 40, width = 320, height = 220, xFrom = 0, xTo = 1, yFrom = 0, yTo = 1, lines = [], dot, xLabel, yLabel, color = 'white' }) => {
  const id = useId().replace(/\W/g, '');
  const place = (px, py) => [number(x) + 16 + (number(px) - xFrom) / (xTo - xFrom || 1) * (width - 32), number(y) + height - 16 - (number(py) - yFrom) / (yTo - yFrom || 1) * (height - 32)];
  const names = lines.flatMap(({ points, f, label }) => {
    if (!label) return [];
    const last = f ? [xTo, f(xTo)] : clean(points).at(-1);
    return last && Number.isFinite(last[1]) ? [{ label, y: Math.max(number(y) + 34, Math.min(number(y) + height - 14, place(...last)[1] - 16)) }] : [];
  }).sort((a, b) => a.y - b.y).map((name, i, all) => ({ ...name, y: i && name.y - all[i - 1].y < 30 ? all[i - 1].y + 32 : name.y }));
  return (
    <g>
      <clipPath id={id}><rect x={x} y={y} width={width} height={height} rx="22" /></clipPath>
      <Box x={x} y={y} width={width} height={height} round={22} color={color} ink={false} />
      <g clipPath={`url(#${id})`}>
        {lines.map(({ points, f, color: tint = 'green', width: weight = 6, opacity = 1 }, i) => {
          const list = f ? Array.from({ length: 81 }, (_, k) => { const px = xFrom + (xTo - xFrom) * k / 80; return [px, f(px)]; }) : clean(points);
          return <Line key={i} sharp points={list.filter(([, py]) => Number.isFinite(py)).map(([px, py]) => place(px, py))} color={tint} width={weight} opacity={opacity} />;
        })}
      </g>
      {names.map(({ label, y: top }) => <Word key={label} x={number(x) + width - 18} y={top} size={26} align="end">{label}</Word>)}
      {dot && <circle cx={place(...dot)[0]} cy={place(...dot)[1]} r="11" fill={colour('coral')} stroke={INK} strokeWidth="3" />}
      {xLabel && <Word x={number(x) + width / 2} y={number(y) + height + 32}>{xLabel}</Word>}
      {yLabel && <Word x={number(x) + 4} y={number(y) - 12} align="start">{yLabel}</Word>}
    </g>
  );
};

export const Slider = ({ label, value, onChange, min = 0, max = 100, step = 1, say, color = 'leaf' }) => (
  <label>
    <span className="kit-label">{label}<span>{typeof say === 'function' ? say(value) : say ?? value}</span></span>
    <input className="kit-slider" type="range" min={min} max={max} step={step} value={value} onChange={(event) => onChange(Number(event.target.value))} style={{ '--paint': colour(color), '--filled': `${(value - min) / (max - min || 1) * 100}%` }} />
  </label>
);

export const Choices = ({ label, options, value, onChange }) => (
  <div role="group" aria-label={label}>
    {label && <span className="kit-label">{label}</span>}
    <div className="kit-options">
      {options.map((option) => {
        const [id, name] = Array.isArray(option) ? option : [option, option];
        return <button key={id} type="button" className="kit-button" aria-pressed={value === id} onClick={() => onChange(id)}>{name}</button>;
      })}
    </div>
  </div>
);

export const Button = ({ onClick, children }) => <button type="button" className="kit-button kit-main" onClick={onClick}>{children}</button>;
