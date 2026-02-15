import type { Task } from '../../types/task.ts';
import styles from './TaskRowOverlay.module.css';

interface TaskRowOverlayProps {
  task: Task;
}

export default function TaskRowOverlay({ task }: TaskRowOverlayProps) {
  return (
    <div className={styles.overlay}>
      <span className={`${styles.status} ${task.status === '完了' ? styles.complete : styles.incomplete}`}>
        {task.status}
      </span>
      <span className={styles.name}>{task.name || 'タスク名なし'}</span>
    </div>
  );
}
