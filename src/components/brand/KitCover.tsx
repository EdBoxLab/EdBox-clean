import { paintUrl } from '@/lib/art/drawing';

type Tint = [color: string, cx: number, cy: number, rx: number, ry: number];

interface Scene {
  paper: string;
  paint: Tint[];
  ink: string;
}

const SCENES: Scene[] = [
  { paper: '#dcebf4', paint: [['#ffc93d', 72, 26, 13, 12], ['#7fbf8d', 28, 84, 46, 25], ['#3f8d6f', 78, 92, 44, 26]], ink: 'M0 76C16 58 38 58 54 76C68 62 86 62 100 70M72 8V3M86 14L90 10M58 14L54 10' },
  { paper: '#f6e3d2', paint: [['#f08672', 50, 48, 24, 23], ['#ffc93d', 50, 48, 10, 10], ['#5aa57f', 34, 84, 15, 7]], ink: 'M50 70C48 82 51 92 50 100M50 88C40 88 30 84 25 76C36 74 46 78 50 88M43 47C46 41 54 41 57 47' },
  { paper: '#e4ecd3', paint: [['#8cc25d', 47, 62, 27, 30], ['#2f7f73', 58, 70, 14, 20], ['#e9dc6a', 38, 50, 11, 12]], ink: 'M50 98C46 78 48 56 58 32M50 78C42 74 34 68 30 58M51 64C60 60 66 54 69 46M53 50C47 47 42 42 41 37' },
  { paper: '#dfe6f3', paint: [['#6fb1dd', 50, 78, 62, 18], ['#3f7fae', 60, 95, 62, 16], ['#fbe3c4', 34, 36, 15, 14]], ink: 'M-2 66C10 58 20 58 32 66S56 74 68 66S90 58 102 66M4 82C16 74 28 74 40 82S64 90 76 82S94 76 102 80' },
  { paper: '#f7ebc6', paint: [['#f2a65a', 50, 56, 24, 22], ['#c9713f', 60, 64, 13, 13], ['#8fc6b4', 82, 26, 7, 7]], ink: 'M14 68C26 80 66 72 88 44M88 44C96 32 78 32 62 40M20 24L20.5 24.5M40 16L40.5 16.5M88 84L88.5 84.5M16 90L16.5 90.5' },
  { paper: '#ece2ef', paint: [['#a58fca', 34, 66, 22, 22], ['#f08672', 66, 50, 18, 18], ['#6fb1dd', 58, 84, 16, 15]], ink: 'M34 66L66 50L58 84ZM66 50L84 28M34 66L14 46' },
];

const seedOf = (id: string) => [...id].reduce((sum, letter) => (sum * 31 + letter.charCodeAt(0)) >>> 0, 7);

interface KitCoverProps {
  id: string;
  title: string;
  className?: string;
}

export const KitCover = ({ id, title, className = '' }: KitCoverProps) => {
  const seed = seedOf(id);
  const { paper, paint, ink } = SCENES[seed % SCENES.length];
  const art = paintUrl({
    x: 0, y: 0, width: 200, height: 200, from: 0, to: 0, wobble: 13,
    blobs: paint.map(([color, cx, cy, rx, ry]) => ({ color, cx, cy, rx, ry, opacity: 0.82 })),
  }, seed % 97);

  return (
    <span className={`relative block aspect-[4/5] overflow-hidden rounded-[10px_26px_24px_12px] ${className}`} style={{ background: paper }}>
      <span className="absolute inset-x-0 bottom-0 aspect-square" style={{ background: `url("${art}") center / 140% 140% no-repeat`, mixBlendMode: 'multiply' }} />
      <svg viewBox="0 0 100 100" className="absolute inset-x-0 bottom-0 aspect-square w-full" fill="none" stroke="#123f3b" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={ink} /></svg>
      <span className="absolute inset-y-0 left-0 w-[5%] bg-[#123f3b]/10" />
      <span className="font-display absolute inset-x-[11%] top-[7%] line-clamp-3 text-[clamp(1.15rem,1.7vw,1.55rem)] leading-[1.08]">{title}</span>
    </span>
  );
};
