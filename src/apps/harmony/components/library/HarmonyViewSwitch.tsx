/**
 * HarmonyViewSwitch - Progression | Explorer, at the top of each view's list
 */

import { useSharedStore } from '../../../../shared/store';
import { useExplorerStore } from '../../store/useExplorerStore';
import type { HarmonyView } from '../../types/song';
import styles from './HarmonyScalePanel.module.css';

const VIEWS: ReadonlyArray<{ value: HarmonyView; label: string; tab: string }> = [
  { value: 'progression', label: 'Progression', tab: 'presets' },
  { value: 'explorer', label: 'Explorer', tab: 'melodies' },
];

export function HarmonyViewSwitch() {
  const view = useExplorerStore((state) => state.view);
  const setView = useExplorerStore((state) => state.setView);
  const setActiveLibraryTab = useSharedStore((state) => state.setActiveLibraryTab);

  return (
    <div className={styles.power}>
      <div className={styles.toggle} role="group" aria-label="Harmony view">
        {VIEWS.map(({ value, label, tab }) => (
          <button
            key={value}
            className={`${styles.toggleButton} ${view === value ? styles.toggleActive : ''}`}
            aria-pressed={view === value}
            onClick={() => {
              setView(value);
              setActiveLibraryTab(tab);
            }}
          >
            {label}
          </button>
        ))}
      </div>
    </div>
  );
}
