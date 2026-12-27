import styles from './genie.module.css';

const DROP = 'M52 7C59 26 86 39 87 64C87 84 70 95 50 95C30 95 13 83 14 63C15 41 44 30 52 7Z';

export const Genie = ({ className = 'h-8 w-8', isThinking = false }: { className?: string; isThinking?: boolean }) => (
  <svg viewBox="0 0 100 100" className={`${className} ${styles.genie} ${isThinking ? styles.thinking : ''}`} aria-hidden>
    <g style={{ mixBlendMode: 'multiply' }}>
      <path d={DROP} fill="#9ccb6b" opacity="0.8" transform="translate(-5 3) rotate(-5 50 60)" />
      <path d="M22 60C30 44 60 52 84 66C82 86 66 92 50 92C32 92 18 80 22 60Z" fill="#2f7f73" opacity="0.42" />
      <ellipse cx="62" cy="42" rx="15" ry="19" fill="#f2d95c" opacity="0.6" transform="rotate(24 62 42)" />
      <ellipse cx="29" cy="72" rx="8" ry="5.5" fill="#f08672" opacity="0.75" />
      <ellipse cx="73" cy="72" rx="8" ry="5.5" fill="#f08672" opacity="0.75" />
    </g>
    <path d={DROP} fill="none" stroke="#123f3b" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
    <g className={styles.eyes} fill="#123f3b"><ellipse cx="39" cy="62" rx="4.6" ry="6" /><ellipse cx="63" cy="62" rx="4.6" ry="6" /></g>
    <path d="M45 75C48 79.5 55 79.5 58 75" fill="none" stroke="#123f3b" strokeWidth="4" strokeLinecap="round" />
  </svg>
);
