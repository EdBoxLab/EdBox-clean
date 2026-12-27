import Link from 'next/link';

const MARK = 'M17.6 50L82.4 50.0L82.7 46.9L82.7 43.8L82.8 40.5L83.3 36.8L84.4 32.4L85.7 27.3L86.0 22.0L84.5 17.5L81.0 14.7L76.1 14.0L70.8 14.7L65.9 16.0L61.8 16.9L58.3 17.3L55.1 17.3L52.0 17.4L48.9 17.8L45.9 18.4L43.1 19.3L40.3 20.4L37.7 21.8L35.2 23.3L32.8 24.9L30.6 26.7L28.5 28.7L26.6 30.8L24.8 33.0L23.1 35.4L21.6 37.9L20.3 40.5L19.2 43.3L18.4 46.1L17.7 49.1L17.4 52.2L17.3 55.3L17.3 58.6L16.9 62.1L15.9 66.3L14.7 71.2L14.0 76.5L14.9 81.3L17.8 84.7L22.4 86.0L27.7 85.6L32.8 84.3L37.1 83.3L40.7 82.8L44.0 82.7L47.1 82.7L50.2 82.4L53.2 81.8L56.1 81.0L58.9 79.9L61.6 78.6L64.1 77.2L66.5 75.6L68.8 73.8L70.9 71.9L72.9 69.8L74.7 67.6';

export const Mark = ({ className = 'h-9 w-9' }: { className?: string }) => (
  <svg viewBox="0 0 100 100" fill="none" stroke="currentColor" strokeWidth="11" strokeLinejoin="round" strokeLinecap="round" className={className} aria-hidden>
    <path d={MARK} />
  </svg>
);

export const Logo = ({ href = '/' }: { href?: string }) => (
  <Link href={href} className="flex w-fit items-center gap-2 font-display text-[1.65rem] leading-none tracking-[-0.02em]">
    <Mark />
    edbox
  </Link>
);
