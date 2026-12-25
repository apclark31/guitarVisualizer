/**
 * FretRow - Every fret on one string, to pick the note for tablature without a keyboard
 *
 * Frets outside the key are there too, only quieter. On phones it scrolls sideways, and four
 * buttons below move along the melody and between strings.
 */

import { useLayoutEffect, useRef } from 'react';
import { FRET_COUNT } from '../../../../shared/config/constants';
import type { KeyContext } from '../../../../shared/types';
import { getNoteName } from '../../lib/note-names';
import styles from './FretRow.module.css';

interface FretRowProps {
  musicKey: KeyContext;
  chromas: readonly number[];
  /** Pitch of the open string */
  openMidi: number;
  stringName: string;
  /** The fret in use, or null for a note that isn't there yet */
  fret: number | null;
  /** The fret to scroll to */
  nearFret: number;
  onFret: (fret: number) => void;
  /** Phones only */
  onStep?: { note: (direction: 1 | -1) => void; string: (direction: 1 | -1) => void };
}

export function FretRow({ musicKey, chromas, openMidi, stringName, fret, nearFret, onFret, onStep }: FretRowProps) {
  const rowRef = useRef<HTMLDivElement>(null);
  const hasScrolledRef = useRef(false);

  useLayoutEffect(() => {
    const row = rowRef.current;
    const button = row?.children[nearFret];
    if (!row || !(button instanceof HTMLElement)) return;
    row.scrollTo({
      left: button.offsetLeft - (row.clientWidth - button.offsetWidth) / 2,
      behavior: hasScrolledRef.current ? 'smooth' : 'instant',
    });
    hasScrolledRef.current = true;
  }, [nearFret, openMidi]);

  return (
    <div className={onStep ? styles.phone : styles.desktop}>
      <div ref={rowRef} className={styles.frets} role="group" aria-label={`Fret on the ${stringName} string`}>
        {Array.from({ length: FRET_COUNT + 1 }, (_, i) => {
          const isInKey = chromas.includes((openMidi + i) % 12);
          const name = getNoteName(openMidi + i, musicKey);
          return (
            <button
              key={i}
              className={`${styles.fret} ${isInKey ? '' : styles.outside} ${i === fret ? styles.on : ''}`}
              aria-pressed={i === fret}
              aria-label={`Fret ${i}, ${name}${isInKey ? '' : ', outside the key'}`}
              onClick={() => onFret(i)}
            >
              {i}
              <small>{name}</small>
            </button>
          );
        })}
      </div>
      {onStep && (
        <div className={styles.steps}>
          <button onClick={() => onStep.note(-1)}>‹ Note</button>
          <button aria-label="String up" onClick={() => onStep.string(1)}>String ▲</button>
          <button aria-label="String down" onClick={() => onStep.string(-1)}>String ▼</button>
          <button onClick={() => onStep.note(1)}>Note ›</button>
        </div>
      )}
    </div>
  );
}
