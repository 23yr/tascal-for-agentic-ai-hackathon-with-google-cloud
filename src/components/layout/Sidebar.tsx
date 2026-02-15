import type { ReactNode } from 'react';
import { Link } from 'react-router';
import styles from './Sidebar.module.css';

interface SidebarProps {
  width: number;
  header: ReactNode;
  children: ReactNode;
}

export default function Sidebar({ width, header, children }: SidebarProps) {
  return (
    <aside className={styles.sidebar} style={{ width }}>
      <div className={styles.header}>
        {header}
        <Link to="/settings" className={styles.navLink}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="12" cy="12" r="3" />
            <path d="M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42" />
          </svg>
          API設定
        </Link>
      </div>
      <div className={styles.treeContainer}>
        {children}
      </div>
    </aside>
  );
}
