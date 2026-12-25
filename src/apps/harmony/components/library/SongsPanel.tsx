/**
 * SongsPanel - Your songs, the examples and common chord progressions, as a LibrarySheet tab panel
 */

import { useState } from 'react';
import { useSharedStore } from '../../../../shared/store';
import type { KeyContext } from '../../../../shared/types';
import { EXAMPLE_SONGS } from '../../config/example-songs';
import type { ExampleGroup } from '../../config/example-songs';
import { PRESETS } from '../../config/presets';
import { getKeyChords } from '../../lib/song-link';
import { useSongStore } from '../../store/useSongStore';
import type { TimeSignature } from '../../types/song';
import panel from './HarmonyScalePanel.module.css';
import styles from './SongsPanel.module.css';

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

const DEFAULT_KEY: KeyContext = { root: 'C', type: 'major' };

export function SongsPanel() {
  const closeLibrary = useSharedStore((state) => state.closeLibrary);
  const openSongId = useSongStore((state) => state.song?.id);
  const savedSongs = useSongStore((state) => state.savedSongs);
  const keyContext = useSharedStore((state) => state.keyContext);
  const { openExample, openPreset, openSaved, closeSong, renameSong, deleteSong } = useSongStore.getState();

  const key = keyContext ?? DEFAULT_KEY;
  const numerals = getKeyChords(key).map((chord) => chord.numeral);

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
            closeSong();
            closeLibrary();
          }}
        >
          New song
        </button>

        <h4 className={panel.optionTitle}>Yours</h4>
        {savedSongs.length === 0 && (
          <p className={styles.hint}>Songs you make are saved here, on this device.</p>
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
                  aria-label="Song name"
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
        <div className={styles.group}>
          <h4 className={panel.optionTitle}>Chord progressions</h4>
          {PRESETS.map((preset) => (
            <button
              key={preset.id}
              className={`${panel.scale} ${preset.id === openSongId ? panel.scaleActive : ''}`}
              aria-pressed={preset.id === openSongId}
              onClick={() => open(() => openPreset(preset.id, key))}
            >
              <span className={`${styles.name} ${preset.id === openSongId ? panel.scaleNameActive : ''}`}>
                {preset.name.replace(/ \(.*\)$/, '')}
              </span>
              <span className={panel.scaleNotes}>{preset.degrees.map((d) => numerals[d - 1]).join(' ')}</span>
            </button>
          ))}
        </div>
        <p className={styles.hint}>Change one of these and it becomes your own copy.</p>
      </div>
    </div>
  );
}
