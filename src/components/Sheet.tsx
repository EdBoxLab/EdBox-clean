import { Markdown } from './Markdown';
import styles from './sheet.module.css';

export const Sheet = ({ children }: { children: string }) => (
  <div className={`max-w-[66ch] ${styles.sheet}`}><Markdown>{children}</Markdown></div>
);
