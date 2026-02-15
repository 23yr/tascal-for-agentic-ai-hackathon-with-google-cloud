import styles from './ResizeHandle.module.css';

interface ResizeHandleProps {
  onMouseDown: (e: React.MouseEvent) => void;
}

export default function ResizeHandle({ onMouseDown }: ResizeHandleProps) {
  return <div className={styles.handle} onMouseDown={onMouseDown} />;
}
