import { useState, useRef, useEffect, useCallback } from 'react';
import type { TaskStatus } from '../../../types/task.ts';
import styles from './StatusCell.module.css';

interface StatusCellProps {
  status: TaskStatus;
  onChange: (status: TaskStatus) => void;
  onOpenChange?: (open: boolean) => void;
}

const statuses: TaskStatus[] = ['未完了', '完了'];

export default function StatusCell({ status, onChange, onOpenChange }: StatusCellProps) {
  const [open, setOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);

  const setOpenWithNotify = useCallback((value: boolean) => {
    setOpen(value);
    onOpenChange?.(value);
  }, [onOpenChange]);

  useEffect(() => {
    if (!open) return;
    const handleClick = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setOpenWithNotify(false);
      }
    };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, [open, setOpenWithNotify]);

  return (
    <div className={styles.wrapper} ref={wrapperRef}>
      <button
        className={`${styles.badge} ${status === '完了' ? styles.complete : styles.incomplete}`}
        onClick={(e) => { e.stopPropagation(); setOpenWithNotify(!open); }}
      >
        {status}
      </button>
      {open && (
        <div className={styles.dropdown}>
          {statuses.map(s => (
            <button
              key={s}
              className={styles.option}
              onClick={(e) => {
                e.stopPropagation();
                onChange(s);
                setOpenWithNotify(false);
              }}
            >
              <span className={`${styles.dot} ${s === '完了' ? styles.dotComplete : styles.dotIncomplete}`} />
              {s}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
