import styles from './genie.module.css';

const DROP = 'M52 5C59 25 87 39 88 64C88 85 70 96 50 96C30 96 12 84 13 63C14 40 44 29 52 5Z';

export const Genie = ({ className = 'h-8 w-8', isThinking = false }: { className?: string; isThinking?: boolean }) => (
  <svg viewBox="0 0 100 100" className={`${className} ${styles.genie} ${isThinking ? styles.thinking : ''}`} aria-hidden>
    <path d={DROP} fill="#2f7f73" />
    <g className={styles.light}>
      <path d="M52 5C59 25 87 39 88 64C88 74 84 82 77 88C80 62 50 56 52 5Z" fill="#8cc25d" />
      <ellipse cx="38" cy="68" rx="15" ry="17" fill="#ffc93d" />
    </g>
  </svg>
);
