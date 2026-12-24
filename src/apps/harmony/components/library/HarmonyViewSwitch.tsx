/**
 * HarmonyViewSwitch - Progressions | Explorer, at the top of Harmony's library
 */

import { useLocation, useNavigate } from 'react-router-dom';
import { getViewFromUrl, HARMONY_PATHS } from '../../lib/harmony-view';
import type { HarmonyView } from '../../lib/harmony-view';
import styles from './HarmonyScalePanel.module.css';

const VIEWS: ReadonlyArray<{ value: HarmonyView; label: string }> = [
  { value: 'progressions', label: 'Progressions' },
  { value: 'explorer', label: 'Explorer' },
];

export function HarmonyViewSwitch() {
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const view = getViewFromUrl(pathname, search);

  return (
    <div className={styles.power}>
      <div className={styles.toggle} role="group" aria-label="Harmony view">
        {VIEWS.map(({ value, label }) => (
          <button
            key={value}
            className={`${styles.toggleButton} ${view === value ? styles.toggleActive : ''}`}
            aria-pressed={view === value}
            onClick={() => navigate(HARMONY_PATHS[value])}
          >
            {label}
          </button>
        ))}
      </div>
    </div>
  );
}
