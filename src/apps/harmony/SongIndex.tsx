/**
 * SongIndex - Every song that comes with Harmony, each with its own address to link to
 *
 * The same list as the Library's Songs tab, without your own songs, which only exist on your device.
 */

import { useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useSharedStore } from '../../shared/store';
import { SongLabel } from './components/library/SongsPanel';
import panel from './components/library/HarmonyScalePanel.module.css';
import { EXAMPLE_GROUPS, EXAMPLE_SONGS } from './config/example-songs';
import { getExamplePath, HARMONY_PATH } from './lib/build-song';
import styles from './SongIndex.module.css';

export function SongIndex() {
  const navigate = useNavigate();
  const isLibraryOpen = useSharedStore((state) => state.isLibraryOpen);

  useEffect(() => {
    document.title = 'Songs | Fret Atlas';
  }, []);

  // The Library needs a song to work on, so it opens in Harmony
  useEffect(() => {
    if (isLibraryOpen) navigate(HARMONY_PATH);
  }, [isLibraryOpen, navigate]);

  return (
    <div className={styles.page}>
      <h1 className={styles.title}>Songs</h1>
      <p className={styles.intro}>
        Every song here has its own link. To link to a song you made, open it and press Share.
      </p>
      <div className={styles.groups}>
        {EXAMPLE_GROUPS.map(({ group, title }) => (
          <section key={group}>
            <h2 className={panel.optionTitle}>{title}</h2>
            <ul className={styles.list}>
              {EXAMPLE_SONGS.filter((song) => song.group === group).map((song) => (
                <li key={song.id}>
                  <Link className={`${panel.scale} ${styles.link}`} to={getExamplePath(song.id)}>
                    <SongLabel song={song} />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
