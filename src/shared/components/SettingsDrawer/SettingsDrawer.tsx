/**
 * SettingsDrawer - Display preferences, opened from the cog in the header
 *
 * Preferences only; navigation stays in the main menu. Every setting here is
 * remembered in this browser.
 */

import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { useIsMobile } from '../../hooks/useIsMobile';
import { useNeckView } from '../../hooks/useNeckView';
import { useTheme } from '../../hooks/useTheme';
import { useSharedStore } from '../../store/useSharedStore';
import styles from './SettingsDrawer.module.css';

interface SettingsDrawerProps {
  isOpen: boolean;
  onClose: () => void;
}

interface SettingProps<T extends string> {
  label: string;
  hint?: string;
  value: T;
  options: ReadonlyArray<{ value: T; label: string }>;
  onChange: (value: T) => void;
}

function Setting<T extends string>({ label, hint, value, options, onChange }: SettingProps<T>) {
  return (
    <fieldset className={styles.setting}>
      <legend className={styles.label}>{label}</legend>
      <div className={styles.options}>
        {options.map((option) => (
          <button
            key={option.value}
            className={`${styles.option} ${option.value === value ? styles.optionActive : ''}`}
            aria-pressed={option.value === value}
            onClick={() => onChange(option.value)}
          >
            {option.label}
          </button>
        ))}
      </div>
      {hint && <p className={styles.hint}>{hint}</p>}
    </fieldset>
  );
}

export function SettingsDrawer({ isOpen, onClose }: SettingsDrawerProps) {
  const { theme, setTheme } = useTheme();
  const handedness = useSharedStore((state) => state.handedness);
  const setHandedness = useSharedStore((state) => state.setHandedness);
  const neckView = useNeckView();
  const setNeckView = useSharedStore((state) => state.setNeckView);
  const isMobile = useIsMobile();
  const isNeckHidden = useSharedStore((state) => state.isNeckHidden);
  const setNeckHidden = useSharedStore((state) => state.setNeckHidden);
  const { songView, setSongView, tabTracks, setTabTracks, tabRhythm, setTabRhythm } = useSharedStore();
  // Only Harmony has something to show in the neck's place
  const canHideNeck = useLocation().pathname.startsWith('/harmony');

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
          <Setting
            label="Neck size"
            hint={
              canHideNeck
                ? 'Larger scrolls sideways. Hidden shows your whole song instead.'
                : isMobile
                ? 'Whole neck shows every fret but small. Larger is easier to tap, and scrolls sideways.'
                : 'Larger scrolls sideways.'
            }
            value={canHideNeck && isNeckHidden ? 'hidden' : neckView ?? 'fit'}
            options={[
              { value: 'fit', label: 'Whole neck' },
              { value: 'scroll', label: 'Larger' },
              ...(canHideNeck ? [{ value: 'hidden', label: 'Hidden' } as const] : []),
            ]}
            onChange={(view) => {
              if (canHideNeck) setNeckHidden(view === 'hidden');
              if (view !== 'hidden') setNeckView(view);
            }}
          />
          {canHideNeck && isNeckHidden && (
            <Setting
              label="In the neck's place"
              value={songView}
              options={[
                { value: 'blocks', label: 'Blocks' },
                { value: 'tab', label: 'Tab' },
              ]}
              onChange={setSongView}
            />
          )}
          {canHideNeck && isNeckHidden && songView === 'tab' && (
            <>
              <Setting
                label="Tab tracks"
                hint={tabTracks === 'one' ? 'Melody notes are the white tags.' : 'Melody above, chords below.'}
                value={tabTracks}
                options={[
                  { value: 'two', label: 'Two tracks' },
                  { value: 'one', label: 'One staff' },
                ]}
                onChange={setTabTracks}
              />
              <Setting
                label="Tab rhythm"
                hint={tabRhythm === 'lines' ? 'Lines show how long a note rings.' : 'Stems and beams, as in printed tab.'}
                value={tabRhythm}
                options={[
                  { value: 'stems', label: 'Stems' },
                  { value: 'lines', label: 'Length lines' },
                ]}
                onChange={setTabRhythm}
              />
            </>
          )}
          <Setting
            label="Playing hand"
            value={handedness}
            options={[
              { value: 'right', label: 'Right-handed' },
              { value: 'left', label: 'Left-handed' },
            ]}
            onChange={setHandedness}
          />
          <Setting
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
