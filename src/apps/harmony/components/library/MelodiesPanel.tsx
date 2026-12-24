/**
 * MelodiesPanel - Melodies to open in the Explorer, as a LibrarySheet tab panel
 */

import { Fragment } from 'react';
import { useSharedStore } from '../../../../shared/store';
import { EXAMPLE_SONGS } from '../../config/example-songs';
import { useExplorerStore } from '../../store/useExplorerStore';
import { HarmonyViewSwitch } from './HarmonyViewSwitch';
import type { ExampleGroup } from '../../config/example-songs';
import styles from './HarmonyScalePanel.module.css';

const GROUPS: ReadonlyArray<{ group: ExampleGroup; title: string }> = [
  { group: 'groove', title: 'Grooves' },
  { group: 'traditional', title: 'Traditional' },
];

export function MelodiesPanel() {
  const closeLibrary = useSharedStore((state) => state.closeLibrary);
  const openSongId = useExplorerStore((state) => state.song?.id);
  const openExample = useExplorerStore((state) => state.openExample);

  return (
    <div className={styles.panel}>
      <HarmonyViewSwitch />
      <div className={styles.scales}>
        {GROUPS.map(({ group, title }) => (
          <Fragment key={group}>
            <h4 className={styles.optionTitle}>{title}</h4>
            {EXAMPLE_SONGS.filter((song) => song.group === group).map(({ id, name, key, timeSignature }) => (
              <button
                key={id}
                className={`${styles.scale} ${id === openSongId ? styles.scaleActive : ''}`}
                aria-pressed={id === openSongId}
                onClick={() => {
                  openExample(id);
                  closeLibrary();
                }}
              >
                <span className={id === openSongId ? styles.scaleNameActive : ''}>{name}</span>
                <span className={styles.scaleNotes}>
                  {key.root}{key.type === 'minor' ? 'm' : ''} {timeSignature}
                </span>
              </button>
            ))}
          </Fragment>
        ))}
      </div>
    </div>
  );
}
