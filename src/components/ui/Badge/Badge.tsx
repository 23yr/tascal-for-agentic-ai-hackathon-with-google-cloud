import styles from './Badge.module.css';

interface BadgeProps {
  count: number;
  variant: 'incomplete' | 'complete';
}

export default function Badge({ count, variant }: BadgeProps) {
  if (count === 0) return null;
  return (
    <span className={`${styles.badge} ${styles[variant]}`}>
      {count}
    </span>
  );
}
