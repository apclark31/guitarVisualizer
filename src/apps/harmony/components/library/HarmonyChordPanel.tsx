/**
 * HarmonyChordPanel - Chords for the selected place in the song, as a LibrarySheet tab panel
 *
 * With G shows charts of chords that contain the melody note there, In Key those of the key, and
 * All Chords everything by root, family and type. Tapping one plays it and puts it in the song.
 * The sheet stays open, so the next tap swaps it for another.
 */

import { Fragment, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Note } from '@tonaljs/tonal';
import { useSharedStore } from '../../../../shared/store';
import type { KeyContext } from '../../../../shared/types';
import { CHORD_FAMILIES, FAMILY_TO_TYPES, getFamilyForType } from '../../../chords/config/constants';
import type { ChordFamily } from '../../../chords/types';
import type { ChordContent } from '../../lib/chord-edit';
import { getChordName, getChordNumeral } from '../../lib/chord-labels';
import { getChordsInKey, getChordsWithMelody, getChordTones, getHeardNotes } from '../../lib/chord-suggest';
import type { ChordOption } from '../../lib/chord-suggest';
import { getNoteName } from '../../lib/note-names';
import { getChordVoicings, useSongStore } from '../../store/useSongStore';
import type { ChordBlock } from '../../types/song';
import { ChordChart } from './ChordChart';
import styles from './HarmonyChordPanel.module.css';

type Scope = 'with' | 'key' | 'all';

const DEFAULT_KEY: KeyContext = { root: 'C', type: 'major' };
const ROOTS = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

interface TonesProps {
  chromas: readonly number[];
  musicKey: KeyContext;
  melodyChroma: number | null;
}

/** The notes of a chord, with the melody note marked */
function Tones({ chromas, musicKey, melodyChroma }: TonesProps) {
  return chromas.map((chroma, i) => (
    <Fragment key={chroma}>
      {i > 0 && ' '}
      {chroma === melodyChroma ? <mark>{getNoteName(chroma, musicKey)}</mark> : getNoteName(chroma, musicKey)}
    </Fragment>
  ));
}

export function HarmonyChordPanel({ onChoose }: { onChoose: (chord: ChordContent) => void }) {
  const tuning = useSharedStore((state) => state.tuning);
  const keyContext = useSharedStore((state) => state.keyContext);
  const song = useSongStore((state) => state.song);
  const selectedChordId = useSongStore((state) => state.selectedChordId);
  const chordSlot = useSongStore((state) => state.chordSlot);

  const key = song?.key ?? keyContext ?? DEFAULT_KEY;
  const current = song?.chords.find((c) => c.id === selectedChordId) ?? null;
  const place = current ?? chordSlot;
  const start = place?.start ?? 0;
  const length = place?.length ?? 0;

  const heard = useMemo(() => getHeardNotes(song?.melody ?? [], start, length), [song?.melody, start, length]);
  const melodyChroma = heard.length ? heard[0].midi % 12 : null;
  const [chosenScope, setScope] = useState<Scope>(melodyChroma === null ? 'key' : 'with');
  const scope = chosenScope === 'with' && melodyChroma === null ? 'key' : chosenScope;

  const previous = song?.chords.filter((c) => c.start + c.length <= start).at(-1) ?? null;
  const options = useMemo(() => {
    if (scope === 'all') return [];
    const voicings = previous ? getChordVoicings(previous, tuning) : [];
    const before = previous ? (voicings[previous.voicingIndex] ?? voicings[0])?.frets ?? null : null;
    const choices = { key, tuning, getVoicings: getChordVoicings, heard, before };
    return scope === 'with' ? getChordsWithMelody(choices) : getChordsInKey(choices);
  }, [scope, key, tuning, heard, previous]);

  const melodyName = heard.length ? getNoteName(heard[0].midi, key) : null;
  const scopes: ReadonlyArray<{ id: Scope; label: string }> = [
    { id: 'with', label: melodyName ? `With ${melodyName}` : 'With melody' },
    { id: 'key', label: 'In Key' },
    { id: 'all', label: 'All Chords' },
  ];

  return (
    <div className={styles.panel}>
      <div className={styles.scopes} role="group" aria-label="Which chords">
        {scopes.map(({ id, label }) => (
          <button
            key={id}
            className={`${styles.scope} ${scope === id ? styles.scopeActive : ''}`}
            aria-pressed={scope === id}
            disabled={id === 'with' && !melodyName}
            onClick={() => setScope(id)}
          >
            {label}
          </button>
        ))}
      </div>
      {scope === 'all'
        ? <AllChords musicKey={key} melodyChroma={melodyChroma} current={current} onChoose={onChoose} />
        : <Cards key={`${scope} ${start}`} options={options} musicKey={key} melodyChroma={melodyChroma} current={current} onChoose={onChoose} />}
    </div>
  );
}

interface ChoiceProps {
  musicKey: KeyContext;
  melodyChroma: number | null;
  /** The chord in the selected spot */
  current: ChordBlock | null;
  onChoose: (chord: ChordContent) => void;
}

/** Charts in a row to swipe through, or in a grid when there is room */
function Cards({ options, musicKey, melodyChroma, current, onChoose }: ChoiceProps & { options: readonly ChordOption[] }) {
  const tuning = useSharedStore((state) => state.tuning);
  const rowRef = useRef<HTMLDivElement>(null);
  const [more, setMore] = useState({ before: false, after: false });

  const updateMore = useCallback(() => {
    const row = rowRef.current;
    if (!row) return;
    setMore({ before: row.scrollLeft > 4, after: row.scrollLeft < row.scrollWidth - row.clientWidth - 4 });
  }, []);

  // Start at the chord that is in the song
  useLayoutEffect(() => {
    rowRef.current?.querySelector('[aria-pressed="true"]')?.scrollIntoView({ block: 'nearest', inline: 'center' });
    updateMore();
  }, [updateMore]);

  useEffect(() => {
    window.addEventListener('resize', updateMore);
    return () => window.removeEventListener('resize', updateMore);
  }, [updateMore]);

  return (
    <div className={styles.cardArea}>
      <div
        ref={rowRef}
        className={`${styles.cards} ${more.before ? styles.fadeLeft : ''} ${more.after ? styles.fadeRight : ''}`}
        onScroll={updateMore}
      >
        {options.map(({ root, quality, voicingIndex, frets }) => {
          const isOn = current?.root === root && current.quality === quality;
          // The chord in the song shows the voicing it has there
          const shown = isOn ? getChordVoicings(current, tuning)[current.voicingIndex]?.frets ?? frets : frets;
          const name = getChordName(root, quality);
          return (
            <button
              key={name}
              className={`${styles.card} ${isOn ? styles.cardOn : ''}`}
              aria-pressed={isOn}
              onClick={() => onChoose({ root, quality, voicingIndex: isOn ? current.voicingIndex : voicingIndex })}
            >
              <span className={styles.cardName}><em>{getChordNumeral(root, quality, musicKey)}</em> <b>{name}</b></span>
              <ChordChart frets={shown} className={styles.chart} />
              <small><Tones chromas={getChordTones(root, frets, tuning)} musicKey={musicKey} melodyChroma={melodyChroma} /></small>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function AllChords({ musicKey, melodyChroma, current, onChoose }: ChoiceProps) {
  const tuning = useSharedStore((state) => state.tuning);
  const [rootChroma, setRootChroma] = useState(() => Note.chroma(current?.root ?? musicKey.root) ?? 0);
  const [family, setFamily] = useState<ChordFamily>(() => (current && getFamilyForType(current.quality)) ?? 'Major');
  const columnsRef = useRef<HTMLDivElement>(null);
  const root = getNoteName(rootChroma, musicKey);

  useLayoutEffect(() => {
    columnsRef.current?.querySelectorAll('[aria-pressed="true"]').forEach((option) => option.scrollIntoView({ block: 'nearest' }));
  }, []);

  const types = useMemo(() => FAMILY_TO_TYPES[family].map((quality) => {
    const frets = getChordVoicings({ root, quality }, tuning)[0]?.frets;
    return { quality, chromas: frets ? getChordTones(root, frets, tuning) : null };
  }), [family, root, tuning]);

  const optionClass = (isOn: boolean) => `${styles.option} ${isOn ? styles.optionOn : ''}`;

  return (
    <div className={styles.columns} ref={columnsRef}>
      <div className={styles.column} role="group" aria-label="Root">
        {ROOTS.map((name, chroma) => (
          <button key={name} className={optionClass(chroma === rootChroma)} aria-pressed={chroma === rootChroma} onClick={() => setRootChroma(chroma)}>
            {getNoteName(chroma, musicKey)}
          </button>
        ))}
      </div>
      <div className={styles.column} role="group" aria-label="Family">
        {CHORD_FAMILIES.map((name) => (
          <button key={name} className={optionClass(name === family)} aria-pressed={name === family} onClick={() => setFamily(name)}>
            {name}
          </button>
        ))}
      </div>
      <div className={styles.column} role="group" aria-label="Type">
        {types.map(({ quality, chromas }) => {
          const isOn = current !== null && Note.chroma(current.root) === rootChroma && current.quality === quality;
          return (
            <button
              key={quality}
              className={optionClass(isOn)}
              aria-pressed={isOn}
              disabled={!chromas}
              onClick={() => onChoose({ root, quality, voicingIndex: isOn ? current.voicingIndex : 0 })}
            >
              {quality}
              {chromas && <small><Tones chromas={chromas} musicKey={musicKey} melodyChroma={melodyChroma} /></small>}
            </button>
          );
        })}
      </div>
    </div>
  );
}
