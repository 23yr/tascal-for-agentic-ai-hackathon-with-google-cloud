import type { SortDirection } from '../../../types/filter.ts';
import styles from './HeaderSortCell.module.css';

interface HeaderSortCellProps {
  label: string;
  isActive: boolean;
  direction: SortDirection;
  onClick: () => void;
}

export default function HeaderSortCell({ label, isActive, direction, onClick }: HeaderSortCellProps) {
  return (
    <button
      type="button"
      className={`${styles.trigger} ${isActive ? styles.active : ''}`}
      onClick={onClick}
    >
      <span>{label}</span>
      <span className={styles.arrows}>
        <svg
          className={`${styles.arrowUp} ${isActive && direction === 'asc' ? styles.arrowActive : ''}`}
          width="8"
          height="5"
          viewBox="0 0 8 5"
          fill="none"
        >
          <path d="M7 4L4 1L1 4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
        </svg>
        <svg
          className={`${styles.arrowDown} ${isActive && direction === 'desc' ? styles.arrowActive : ''}`}
          width="8"
          height="5"
          viewBox="0 0 8 5"
          fill="none"
        >
          <path d="M1 1L4 4L7 1" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
        </svg>
      </span>
    </button>
  );
}
