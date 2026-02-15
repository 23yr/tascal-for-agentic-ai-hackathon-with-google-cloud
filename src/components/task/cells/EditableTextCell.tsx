import { useState, useRef, useEffect } from 'react';
import styles from './EditableTextCell.module.css';

interface EditableTextCellProps {
  value: string;
  placeholder?: string;
  onChange: (value: string) => void;
}

export default function EditableTextCell({ value, placeholder = '空', onChange }: EditableTextCellProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (editing && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [editing]);

  useEffect(() => {
    setDraft(value);
  }, [value]);

  const commit = () => {
    setEditing(false);
    if (draft !== value) {
      onChange(draft);
    }
  };

  if (editing) {
    return (
      <input
        ref={inputRef}
        className={styles.input}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === 'Enter') commit();
          if (e.key === 'Escape') { setDraft(value); setEditing(false); }
        }}
        onClick={(e) => e.stopPropagation()}
      />
    );
  }

  return (
    <div
      className={`${styles.display} ${!value ? styles.placeholder : ''}`}
      onClick={(e) => { e.stopPropagation(); setEditing(true); }}
    >
      {value || placeholder}
    </div>
  );
}
