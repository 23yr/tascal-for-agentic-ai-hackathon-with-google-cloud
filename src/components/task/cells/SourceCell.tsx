import type { TaskSource } from '../../../types/task.ts';
import styles from './SourceCell.module.css';

interface SourceCellProps {
  source: TaskSource | null;
}

export default function SourceCell({ source }: SourceCellProps) {
  if (!source) return <span className={styles.empty}>-</span>;
  return (
    <span className={`${styles.badge} ${styles[source]}`}>
      {source === 'slack' ? 'Slack' : 'LINE'}
    </span>
  );
}
