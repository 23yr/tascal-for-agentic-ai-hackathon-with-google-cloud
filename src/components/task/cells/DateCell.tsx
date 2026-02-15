import { useState, useRef, useEffect } from 'react';
import styles from './DateCell.module.css';

interface DateCellProps {
  value: string | null;
  onChange: (value: string | null) => void;
}

function formatDate(iso: string): string {
  const d = new Date(iso);
  return `${d.getFullYear()}/${String(d.getMonth() + 1).padStart(2, '0')}/${String(d.getDate()).padStart(2, '0')}`;
}

export default function DateCell({ value, onChange }: DateCellProps) {
  const [editing, setEditing] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (editing && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.showPicker?.();
    }
  }, [editing]);

  if (editing) {
    return (
      <input
        ref={inputRef}
        type="date"
        className={styles.input}
        value={value ?? ''}
        onChange={(e) => {
          onChange(e.target.value || null);
          setEditing(false);
        }}
        onBlur={() => setEditing(false)}
        onClick={(e) => e.stopPropagation()}
      />
    );
  }

  return (
    <div
      className={`${styles.display} ${!value ? styles.placeholder : ''}`}
      onClick={(e) => { e.stopPropagation(); setEditing(true); }}
    >
      {value ? formatDate(value) : '未設定'}
    </div>
  );
}
