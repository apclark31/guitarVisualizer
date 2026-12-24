/**
 * MelodiesPanel - Your melodies and the examples, as a LibrarySheet tab panel
 */

import { useState } from 'react';
import { useSharedStore } from '../../../../shared/store';
import type { KeyContext } from '../../../../shared/types';
import { EXAMPLE_SONGS } from '../../config/example-songs';
import type { ExampleGroup } from '../../config/example-songs';
import { useExplorerStore } from '../../store/useExplorerStore';
import type { TimeSignature } from '../../types/song';
import panel from './HarmonyScalePanel.module.css';
import styles from './MelodiesPanel.module.css';

const GROUPS: ReadonlyArray<{ group: ExampleGroup; title: string }> = [
  { group: 'groove', title: 'Grooves' },
  { group: 'traditional', title: 'Traditional' },
];

const MAX_NAME_LENGTH = 40;

interface SongRowProps {
  song: { name: string; key: KeyContext; timeSignature: TimeSignature };
  isOpen: boolean;
  onOpen: () => void;
}

function SongRow({ song: { name, key, timeSignature }, isOpen, onOpen }: SongRowProps) {
  return (
    <button className={`${panel.scale} ${isOpen ? panel.scaleActive : ''}`} aria-pressed={isOpen} onClick={onOpen}>
      <span className={`${styles.name} ${isOpen ? panel.scaleNameActive : ''}`}>{name}</span>
      <span className={panel.scaleNotes}>
        {key.root}{key.type === 'minor' ? 'm' : ''} {timeSignature}
      </span>
    </button>
  );
}

export function MelodiesPanel() {
  const closeLibrary = useSharedStore((state) => state.closeLibrary);
  const setActiveLibraryTab = useSharedStore((state) => state.setActiveLibraryTab);
  const openSongId = useExplorerStore((state) => state.song?.id);
  const savedSongs = useExplorerStore((state) => state.savedSongs);
  const { openExample, openSaved, closeSong, renameSong, deleteSong } = useExplorerStore.getState();

  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [confirmingId, setConfirmingId] = useState<string | null>(null);

  const open = (openSong: () => void) => {
    openSong();
    closeLibrary();
  };

  return (
    <div className={panel.panel}>
      <div className={panel.scales}>
        <button
          className={styles.newButton}
          onClick={() => {
            // Choosing a key starts it
            closeSong();
            setActiveLibraryTab('key');
          }}
        >
          New melody
        </button>

        <h4 className={panel.optionTitle}>Yours</h4>
        {savedSongs.length === 0 && (
          <p className={styles.hint}>Melodies you make are saved here, on this device.</p>
        )}
        {savedSongs.map((song) => (
          <div key={song.id} className={styles.row}>
            {renamingId === song.id ? (
              <form
                className={styles.renameForm}
                onSubmit={(e) => {
                  e.preventDefault();
                  setRenamingId(null);
                }}
              >
                <input
                  className={styles.input}
                  defaultValue={song.name}
                  maxLength={MAX_NAME_LENGTH}
                  aria-label="Melody name"
                  autoFocus
                  onBlur={(e) => {
                    renameSong(song.id, e.target.value);
                    setRenamingId(null);
                  }}
                />
              </form>
            ) : (
              <SongRow song={song} isOpen={song.id === openSongId} onOpen={() => open(() => openSaved(song.id))} />
            )}
            <button className={styles.action} onClick={() => setRenamingId(song.id)} disabled={renamingId === song.id}>
              Rename
            </button>
            <button
              className={`${styles.action} ${confirmingId === song.id ? styles.confirm : ''}`}
              onBlur={() => setConfirmingId(null)}
              onClick={() => {
                if (confirmingId === song.id) deleteSong(song.id);
                else setConfirmingId(song.id);
              }}
            >
              {confirmingId === song.id ? 'Sure?' : 'Delete'}
            </button>
          </div>
        ))}

        {GROUPS.map(({ group, title }) => (
          <div key={group} className={styles.group}>
            <h4 className={panel.optionTitle}>{title}</h4>
            {EXAMPLE_SONGS.filter((song) => song.group === group).map((song) => (
              <SongRow
                key={song.id}
                song={song}
                isOpen={song.id === openSongId}
                onOpen={() => open(() => openExample(song.id))}
              />
            ))}
          </div>
        ))}
        <p className={styles.hint}>Change one of these and it becomes your own copy.</p>
      </div>
    </div>
  );
}
