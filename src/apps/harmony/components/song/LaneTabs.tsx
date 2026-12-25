/**
 * LaneTabs - Chords | Melody, each with show and sound
 *
 * The tab bar of the editor. On phones the editor is a drawer: a tab opens it, and the open
 * tab closes it again. A lane that isn't there yet is a button that adds it.
 */

import type { LaneState } from '../../store/useSongStore';
import type { Lane } from '../../types/song';
import styles from './LaneTabs.module.css';

interface LaneTabsProps {
  lanes: Record<Lane, LaneState>;
  /** The lane being edited, or null while the editor is closed */
  openLane: Lane | null;
  onSelect: (lane: Lane) => void;
  onToggleShown: (lane: Lane) => void;
  onToggleMuted: (lane: Lane) => void;
}

const LANES: ReadonlyArray<{ lane: Lane; other: Lane; label: string; addLabel: string }> = [
  { lane: 'chords', other: 'melody', label: 'Chords', addLabel: '+ Add chords' },
  { lane: 'melody', other: 'chords', label: 'Melody', addLabel: '+ Add a melody' },
];

function Icon({ path, isOff, offPath }: { path: string; isOff: boolean; offPath: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={path} />
      {isOff && <path d={offPath} />}
    </svg>
  );
}

const EYE = 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM9 12a3 3 0 1 0 6 0 3 3 0 1 0-6 0';
const SPEAKER = 'M4 9v6h4l5 4V5L8 9z';
const SOUND_WAVES = 'M16.500 9a4 4 0 0 1 0 6M19 6.500a8 8 0 0 1 0 11';

export function LaneTabs({ lanes, openLane, onSelect, onToggleShown, onToggleMuted }: LaneTabsProps) {
  return (
    <div className={`${styles.tabs} ${openLane ? styles.open : ''}`}>
      {LANES.map(({ lane, other, label, addLabel }) => {
        const { isAdded, isShown, isMuted } = lanes[lane];
        if (!isAdded) {
          return (
            <button key={lane} className={`${styles.tab} ${styles.add}`} onClick={() => onSelect(lane)}>
              {addLabel}
            </button>
          );
        }
        const isLastShown = isShown && !(lanes[other].isAdded && lanes[other].isShown);
        return (
          <div key={lane} className={`${styles.tab} ${openLane === lane ? styles.active : ''}`}>
            <button className={styles.name} aria-expanded={openLane === lane} aria-label={`Edit ${label.toLowerCase()}`} onClick={() => onSelect(lane)}>
              {label}
            </button>
            <button
              className={styles.icon}
              aria-pressed={isShown}
              aria-label={`Show ${label.toLowerCase()}`}
              disabled={isLastShown}
              onClick={() => onToggleShown(lane)}
            >
              <Icon path={EYE} isOff={!isShown} offPath="M4 3l16 18" />
            </button>
            <button
              className={styles.icon}
              aria-pressed={!isMuted}
              aria-label={`Sound for ${label.toLowerCase()}`}
              onClick={() => onToggleMuted(lane)}
            >
              <Icon path={isMuted ? SPEAKER : `${SPEAKER}${SOUND_WAVES}`} isOff={isMuted} offPath="M17 9l5 6M22 9l-5 6" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
