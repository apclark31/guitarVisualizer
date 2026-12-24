/**
 * SettingsDrawer - Display preferences, opened from the cog in the header
 *
 * Preferences only; navigation stays in the main menu. Every setting here is
 * remembered in this browser.
 */

import { useEffect } from 'react';
import { useIsMobile } from '../../hooks/useIsMobile';
import { useTheme } from '../../hooks/useTheme';
import { useSharedStore } from '../../store/useSharedStore';
import { SegmentedSetting } from '../SegmentedSetting/SegmentedSetting';
import styles from './SettingsDrawer.module.css';

interface SettingsDrawerProps {
  isOpen: boolean;
  onClose: () => void;
}

export function SettingsDrawer({ isOpen, onClose }: SettingsDrawerProps) {
  const { theme, setTheme } = useTheme();
  const handedness = useSharedStore((state) => state.handedness);
  const setHandedness = useSharedStore((state) => state.setHandedness);
  const neckView = useSharedStore((state) => state.neckView);
  const setNeckView = useSharedStore((state) => state.setNeckView);
  const isMobile = useIsMobile();

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  return (
    <>
      {isOpen && <div className={styles.overlay} onClick={onClose} aria-hidden="true" />}
      <aside
        className={`${styles.drawer} ${isOpen ? styles.drawerOpen : ''}`}
        aria-label="Settings"
        inert={!isOpen}
      >
        <div className={styles.header}>
          <h2 className={styles.title}>Settings</h2>
          <button className={styles.closeButton} onClick={onClose} aria-label="Close settings">
            &times;
          </button>
        </div>
        <div className={styles.body}>
          <SegmentedSetting
            label="Neck size"
            hint={
              isMobile
                ? 'Whole neck shows every fret but small. Larger is easier to tap, and scrolls sideways.'
                : 'Larger scrolls sideways.'
            }
            value={neckView ?? 'fit'}
            options={[
              { value: 'fit', label: 'Whole neck' },
              { value: 'scroll', label: 'Larger' },
            ]}
            onChange={setNeckView}
          />
          <SegmentedSetting
            label="Playing hand"
            value={handedness}
            options={[
              { value: 'right', label: 'Right-handed' },
              { value: 'left', label: 'Left-handed' },
            ]}
            onChange={setHandedness}
          />
          <SegmentedSetting
            label="Theme"
            value={theme}
            options={[
              { value: 'dark', label: 'Dark' },
              { value: 'light', label: 'Light' },
            ]}
            onChange={setTheme}
          />
        </div>
      </aside>
    </>
  );
}
