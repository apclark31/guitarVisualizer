/**
 * HarmonyViewSwitch - Progression | Explorer, at the top of Harmony's library
 */

import { useExplorerStore } from '../../store/useExplorerStore';
import type { HarmonyView } from '../../types/song';
import styles from './HarmonyScalePanel.module.css';

const VIEWS: ReadonlyArray<{ value: HarmonyView; label: string }> = [
  { value: 'progression', label: 'Progression' },
  { value: 'explorer', label: 'Explorer' },
];

export function HarmonyViewSwitch() {
  const view = useExplorerStore((state) => state.view);
  const setView = useExplorerStore((state) => state.setView);

  return (
    <div className={styles.power}>
      <div className={styles.toggle} role="group" aria-label="Harmony view">
        {VIEWS.map(({ value, label }) => (
          <button
            key={value}
            className={`${styles.toggleButton} ${view === value ? styles.toggleActive : ''}`}
            aria-pressed={view === value}
            onClick={() => setView(value)}
          >
            {label}
          </button>
        ))}
      </div>
    </div>
  );
}
