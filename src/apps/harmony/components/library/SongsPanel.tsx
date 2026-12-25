/**
 * SongsPanel - Your songs, the examples and common chord progressions, as a LibrarySheet tab panel
 *
 * Songs that come with the app are real links, so they can be copied or opened in a new tab.
 */

import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useSharedStore } from '../../../../shared/store';
import type { KeyContext } from '../../../../shared/types';
import { EXAMPLE_GROUPS, EXAMPLE_SONGS } from '../../config/example-songs';
import { getExamplePath, SONGS_PATH } from '../../lib/build-song';
import { useSongStore } from '../../store/useSongStore';
import type { TimeSignature } from '../../types/song';
import panel from './HarmonyScalePanel.module.css';
import styles from './SongsPanel.module.css';

const MAX_NAME_LENGTH = 40;

interface SongLabelProps {
  song: { name: string; key: KeyContext; timeSignature: TimeSignature; numerals?: string };
  isOpen?: boolean;
}

/** Name, then what kind of song it is */
export function SongLabel({ song: { name, key, timeSignature, numerals }, isOpen = false }: SongLabelProps) {
  return (
    <>
      <span className={`${styles.name} ${isOpen ? panel.scaleNameActive : ''}`}>{name}</span>
      <span className={panel.scaleNotes}>{numerals ?? `${key.root}${key.type === 'minor' ? 'm' : ''} ${timeSignature}`}</span>
    </>
  );
}

export function SongsPanel() {
  const closeLibrary = useSharedStore((state) => state.closeLibrary);
  const openSongId = useSongStore((state) => state.song?.id);
  const savedSongs = useSongStore((state) => state.savedSongs);
  const keyContext = useSharedStore((state) => state.keyContext);
  const { pathname, search } = useLocation();
  const { openExample, openSaved, closeSong, renameSong, deleteSong } = useSongStore.getState();

  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [confirmingId, setConfirmingId] = useState<string | null>(null);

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
              <button
                className={`${panel.scale} ${song.id === openSongId ? panel.scaleActive : ''}`}
                aria-pressed={song.id === openSongId}
                onClick={() => {
                  openSaved(song.id);
                  closeLibrary();
                }}
              >
                <SongLabel song={song} isOpen={song.id === openSongId} />
              </button>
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

        {EXAMPLE_GROUPS.map(({ group, title }) => (
          <div key={group} className={styles.group}>
            <h4 className={panel.optionTitle}>{title}</h4>
            {EXAMPLE_SONGS.filter((song) => song.group === group).map((song) => {
              // Progressions open in the key you are in, the rest in their own
              const key = group === 'progression' ? keyContext : null;
              const path = getExamplePath(song.id, key);
              const isOpen = song.id === openSongId;
              return (
                <Link
                  key={song.id}
                  to={path}
                  replace
                  className={`${panel.scale} ${styles.link} ${isOpen ? panel.scaleActive : ''}`}
                  aria-current={isOpen || undefined}
                  onClick={() => {
                    // The address opens the song, unless we are there already
                    if (path === pathname + search) openExample(song.id, key);
                    closeLibrary();
                  }}
                >
                  <SongLabel song={song} isOpen={isOpen} />
                </Link>
              );
            })}
          </div>
        ))}
        <p className={styles.hint}>Change one of these and it becomes your own copy.</p>
        <Link className={`${panel.scale} ${styles.link}`} to={SONGS_PATH} onClick={closeLibrary}>All songs, with links</Link>
      </div>
    </div>
  );
}
