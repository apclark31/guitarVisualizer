/**
 * TabBar - Shared tab navigation for LibrarySheet
 *
 * Renders a horizontal row of tabs with optional badge counts.
 * Active tab indicated by bottom border + primary color.
 */

import type { LibraryTab } from './types';
import styles from './TabBar.module.css';

interface TabBarProps {
  tabs: LibraryTab[];
  activeTabId: string;
  onTabChange: (tabId: string) => void;
  /** Adds a close button, for a sheet without a backdrop to tap */
  onClose?: () => void;
}

export function TabBar({ tabs, activeTabId, onTabChange, onClose }: TabBarProps) {
  return (
    <div className={styles.tabBar}>
      {tabs.map((tab) => (
        <button
          key={tab.id}
          className={`${styles.tab} ${activeTabId === tab.id ? styles.tabActive : ''}`}
          onClick={() => onTabChange(tab.id)}
        >
          {tab.label}
          {activeTabId !== tab.id && tab.badge !== undefined && tab.badge > 0 && (
            <span className={styles.badge}>{tab.badge}</span>
          )}
        </button>
      ))}
      {onClose && (
        <button className={styles.close} onClick={onClose} aria-label="Close Library">
          <svg viewBox="0 0 22 22" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M4 8l7 7 7-7" />
          </svg>
        </button>
      )}
    </div>
  );
}
