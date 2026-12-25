/**
 * TabRow - The song as tablature: a melody staff and a chord staff, or both on one
 *
 * Takes the place of SongRow inside the tall timeline. For reading and selecting; the editor
 * below still changes notes and chords. Drawn in SVG, `TAB_HEIGHT` tall.
 */

import { Fragment, useMemo } from 'react';
import type { KeyboardEvent, MouseEvent, ReactNode } from 'react';
import { Note } from '@tonaljs/tonal';
import { getIntervalColor } from '../../../../shared/config/theme';
import type { StringIndex, TabRhythmStyle, TabTracks } from '../../../../shared/types';
import { TIMELINE_STEP_WIDTH } from '../../config/constants';
import { SLOT_ID } from '../../hooks/useShownSong';
import type { ShownSong } from '../../hooks/useShownSong';
import { getFreePlace } from '../../lib/chord-edit';
import { getChordName, getChordNumeral } from '../../lib/chord-labels';
import { getNoteName } from '../../lib/note-names';
import { getBarLength, isChordTied, isNoteTied } from '../../lib/song-timeline';
import { getTabRhythm } from '../../lib/tab-rhythm';
import type { TabRhythm } from '../../lib/tab-rhythm';
import { getChordFrets } from '../../store/useSongStore';
import type { ChordBlock, NeckPosition } from '../../types/song';
import type { SongViewProps } from './SongRow';
import styles from './TabRow.module.css';

export interface TabOptions {
  tracks: TabTracks;
  rhythm: TabRhythmStyle;
  tuning: readonly string[];
  /** Where each melody note is played, by id */
  positions: ReadonlyMap<string, NeckPosition>;
}

/** Before the first bar line, for the string names */
export const TAB_PAD = 26;
/** From the start of a beat to the middle of its numbers */
export const TAB_NUMBER_OFFSET = 9;
const TAB_HEIGHT = 290;
const RULER = 18;
const STRINGS = [0, 1, 2, 3, 4, 5] as const;
const GAPS = STRINGS.length - 1;
/** Shorter chords only have room for their name, in sixteenth notes */
const NUMERAL_MIN_LENGTH = 6;

interface Staffs {
  /** Between two strings */
  gap: number;
  /** Top string of each staff, or null when that lane is hidden */
  melody: number | null;
  chords: number | null;
  /** Baseline of the chord names */
  names: number;
  /** Where the stems start, and how long they are */
  stems: number;
  stemLength: number;
  isShared: boolean;
}

function getStaffs(showsMelody: boolean, showsChords: boolean, tracks: TabTracks): Staffs {
  if (showsMelody && showsChords) {
    if (tracks === 'two') {
      const gap = 18;
      const melody = RULER + 13;
      const chords = TAB_HEIGHT - gap * GAPS - 10;
      return { gap, melody, chords, names: chords - 14, stems: melody + gap * GAPS + 13, stemLength: 15, isShared: false };
    }
    const gap = 33;
    const top = RULER + 38;
    return { gap, melody: top, chords: top, names: RULER + 17, stems: top + gap * GAPS + 18, stemLength: 24, isShared: true };
  }
  const gap = 34;
  const top = RULER + (showsChords ? 50 : 32);
  return {
    gap, melody: showsMelody ? top : null, chords: showsChords ? top : null,
    names: RULER + 24, stems: top + gap * GAPS + 18, stemLength: 24, isShared: false,
  };
}

const getX = (time: number) => TAB_PAD + time * TIMELINE_STEP_WIDTH;
const getStringY = (top: number, gap: number, string: number) => top + (GAPS - string) * gap;

/** String names at the left edge, which stay put while the song scrolls */
export function TabStringNames({ shown, tab }: { shown: ShownSong; tab: TabOptions }) {
  const staffs = getStaffs(shown.showsMelody, shown.showsChords, tab.tracks);
  const tops = new Set([staffs.melody, staffs.chords].filter((top) => top !== null));
  return (
    <div className={styles.names} aria-hidden="true">
      {[...tops].flatMap((top) => STRINGS.map((string) => (
        <span key={`${top}-${string}`} style={{ top: getStringY(top, staffs.gap, string) }}>
          {Note.pitchClass(tab.tuning[string])}
        </span>
      )))}
    </div>
  );
}

interface ChoiceProps {
  className: string;
  label: string;
  isPressed: boolean;
  onChoose: () => void;
  children: ReactNode;
}

/** A button inside the drawing */
function Choice({ className, label, isPressed, onChoose, children }: ChoiceProps) {
  return (
    <g
      className={`${styles.choice} ${className}`}
      role="button"
      tabIndex={0}
      aria-label={label}
      aria-pressed={isPressed}
      onClick={(event: MouseEvent) => {
        event.stopPropagation();
        onChoose();
      }}
      onKeyDown={(event: KeyboardEvent) => {
        if (event.key !== 'Enter' && event.key !== ' ') return;
        event.preventDefault();
        onChoose();
      }}
    >
      {children}
    </g>
  );
}

/** Stem, beams and dot of one note, or its rest sign */
function Rhythm({ rhythm, staffs }: { rhythm: TabRhythm; staffs: Staffs }) {
  const { start, isRest, value, beams } = rhythm;
  const x = getX(start) + TAB_NUMBER_OFFSET;
  if (isRest) {
    const y = (staffs.melody ?? 0) + (staffs.gap * GAPS) / 2;
    return (
      <>
        {value >= 8 && <rect className={styles.ink} x={x - 5} y={value === 8 ? y - 5 : y} width={11} height={5} />}
        {value === 4 && <path className={styles.stem} d={`M${x - 3} ${y - 9}l6 7-4 4 5 6c-4-2-7 0-4 4`} />}
        {value < 4 && <path className={styles.stem} d={`M${x - 4} ${y - 5}q3 4 8 0l-5 13${value === 1 ? `M${x - 6} ${y}q3 4 8 0` : ''}`} />}
        {rhythm.isDotted && <circle className={styles.ink} cx={x + 9} cy={y} r={1.7} />}
      </>
    );
  }
  const bottom = staffs.stems + staffs.stemLength;
  return (
    <>
      {value < 16 && <path className={styles.stem} d={`M${x} ${value === 8 ? staffs.stems + staffs.stemLength / 2 : staffs.stems}V${bottom}`} />}
      {rhythm.isDotted && <circle className={styles.ink} cx={x + 6} cy={bottom - 1} r={1.8} />}
      {beams.map((end, level) => (
        <path
          key={level}
          className={`${styles.stem} ${styles.beam}`}
          d={`M${x - 0.8} ${bottom - level * 5}H${end === null ? x + 7 : getX(end) + TAB_NUMBER_OFFSET + 0.8}`}
        />
      ))}
    </>
  );
}

interface TabRowProps extends Pick<
  SongViewProps,
  'selectedNoteId' | 'selectedChordId' | 'isPlaying' | 'lanes' | 'focus' | 'onSelectNote' | 'onSelectSlot' | 'onSelectChord' | 'onSelectChordSlot'
> {
  shown: ShownSong;
  /** How much to draw, in sixteenth notes */
  length: number;
  tab: TabOptions;
}

export function TabRow({
  shown, length, tab, selectedNoteId, selectedChordId, isPlaying, lanes, focus,
  onSelectNote, onSelectSlot, onSelectChord, onSelectChordSlot,
}: TabRowProps) {
  const { song, melody, timedMelody, chords, slot, chordSlot, showsMelody, showsChords } = shown;
  const { tracks, tuning, positions } = tab;
  const staffs = getStaffs(showsMelody, showsChords, tracks);
  const { gap } = staffs;
  const barLength = getBarLength(song.timeSignature);
  const isSmall = gap < 20;
  const fontSize = isSmall ? 13 : 16;
  const width = getX(length) + 10;
  const tops = [...new Set([staffs.melody, staffs.chords].filter((top) => top !== null))];
  const showsStems = tab.rhythm === 'stems';

  const rhythms = useMemo(
    () => getTabRhythm(timedMelody.filter(({ note }) => note.id !== SLOT_ID), song.timeSignature),
    [timedMelody, song.timeSignature]
  );
  const frets = useMemo(() => {
    const shapes = new Map<string, (number | null)[]>();
    return new Map(chords.filter((c) => c.id !== SLOT_ID).map((chord) => {
      const key = `${chord.root} ${chord.quality} ${chord.voicingIndex}`;
      const shape = shapes.get(key) ?? (() => {
        const state = getChordFrets(chord, tuning);
        return STRINGS.map((string) => state[string as StringIndex]);
      })();
      shapes.set(key, shape);
      return [chord.id, shape] as const;
    }));
  }, [chords, tuning]);

  // While playing, what has been heard steps back
  const now = isPlaying
    ? Math.max(
        timedMelody.find(({ note }) => note.id === selectedNoteId)?.start ?? 0,
        chords.find((c) => c.id === selectedChordId)?.start ?? 0
      )
    : 0;
  const pastClass = (end: number) => (isPlaying && end <= now ? styles.past : '');
  const bar = (time: number) => `bar ${Math.floor(time / barLength) + 1}`;

  /** Numbers cover the string behind them, so they stay readable */
  const renderNumber = (x: number, y: number, text: string, className: string) => {
    const covered = text.length > 2 ? 22 : text.length > 1 ? 17 : 11;
    return (
      <>
        <rect className={styles.cover} x={x - covered / 2} y={y - 7} width={covered} height={14} />
        <text className={className} x={x} y={y + fontSize * 0.36} textAnchor="middle" fontSize={fontSize}>{text}</text>
      </>
    );
  };

  const renderChord = (chord: ChordBlock, index: number) => {
    if (staffs.chords === null) return null;
    const x = getX(chord.start);
    const top = staffs.names - 15;
    const bottom = staffs.chords + gap * GAPS + 9;
    const box = { x: x + 1, y: top, width: Math.max(4, chord.length * TIMELINE_STEP_WIDTH - 3), height: bottom - top, rx: 8 };
    if (chord.id === SLOT_ID) {
      return (
        <Choice
          key={chord.id}
          className={chordSlot?.isSelected ? styles.slotSelected : styles.slot}
          label={`Next chord, ${bar(chord.start)}`}
          isPressed={Boolean(chordSlot?.isSelected)}
          onChoose={() => onSelectChordSlot(chord.start)}
        >
          <rect {...box} />
          <text x={box.x + box.width / 2} y={(top + bottom) / 2 + 6} textAnchor="middle" fontSize={18}>+</text>
        </Choice>
      );
    }
    const isSelected = chord.id === selectedChordId;
    const isTied = isChordTied(chords, index);
    const name = getChordName(chord.root, chord.quality);
    const root = Note.chroma(chord.root) ?? 0;
    return (
      <Choice
        key={chord.id}
        className={[
          styles.chord, isSelected ? styles.selected : '', focus === 'chords' || isPlaying ? styles.active : '',
          lanes.chords.isMuted ? styles.muted : pastClass(chord.start + chord.length),
        ].join(' ')}
        label={`${name}${isTied ? ', tied' : ''}, ${bar(chord.start)}`}
        isPressed={isSelected}
        onChoose={() => onSelectChord(chord.id)}
      >
        <rect className={styles.box} {...box} />
        {STRINGS.map((string) => {
          const y = getStringY(staffs.chords ?? 0, gap, string);
          return <path key={string} className={styles.string} d={`M${box.x} ${y}h${box.width}`} />;
        })}
        {!isTied && (
          <>
            <text className={styles.name} x={x + 8} y={staffs.names + 1}>
              {name}{chord.length >= NUMERAL_MIN_LENGTH && <tspan> {getChordNumeral(chord.root, chord.quality, song.key)}</tspan>}
            </text>
            {(frets.get(chord.id) ?? []).map((fret, string) => {
              if (fret === null) return null;
              const y = getStringY(staffs.chords ?? 0, gap, string);
              const semitones = ((Note.midi(tuning[string]) ?? 0) + fret - root) % 12;
              const center = x + TAB_NUMBER_OFFSET;
              return (
                <Fragment key={string}>
                  {!(isPlaying && isSelected) && renderNumber(center, y, String(fret), styles.chordNumber)}
                  {/* Sounding now: the same colors as on the neck */}
                  {isPlaying && isSelected && (
                    <>
                      <circle cx={center} cy={y} r={isSmall ? 8.6 : 12} fill={getIntervalColor(semitones)} />
                      <text className={styles.sounding} x={center} y={y + fontSize * 0.36} textAnchor="middle" fontSize={fontSize}>{fret}</text>
                    </>
                  )}
                </Fragment>
              );
            })}
          </>
        )}
      </Choice>
    );
  };

  const renderNote = ({ note, start }: (typeof timedMelody)[number], index: number) => {
    if (staffs.melody === null) return null;
    const x = getX(start);
    const blockWidth = note.length * TIMELINE_STEP_WIDTH;
    if (note.id === SLOT_ID) {
      const top = staffs.isShared ? staffs.stems - 4 : staffs.melody - 9;
      const height = staffs.isShared ? staffs.stemLength + 8 : gap * GAPS + 18;
      return (
        <Choice
          key={note.id}
          className={slot?.isSelected ? styles.slotSelected : styles.slot}
          label={`Next note, ${bar(start)}`}
          isPressed={Boolean(slot?.isSelected)}
          onChoose={onSelectSlot}
        >
          <rect x={x + 1} y={top} width={Math.max(4, blockWidth - 3)} height={height} rx={8} />
          <text x={x + blockWidth / 2} y={top + height / 2 + 6} textAnchor="middle" fontSize={18}>+</text>
        </Choice>
      );
    }
    const isSelected = note.id === selectedNoteId;
    const isTied = isNoteTied(melody, index);
    const position = positions.get(note.id);
    const center = x + TAB_NUMBER_OFFSET;
    const y = position ? getStringY(staffs.melody, gap, position.stringIndex) : staffs.melody + (gap * GAPS) / 2;
    const text = !position ? '' : isTied ? `(${position.fret})` : String(position.fret);
    const half = isSmall ? 8.8 : 12;
    const halfWidth = Math.max(half, text.length > 2 ? 14 : text.length > 1 ? 10 : 0);
    // On a shared staff every melody note is a tag, to tell it from the chord
    const isTag = position && (isSelected || staffs.isShared);
    const name = note.midi === null ? 'Rest' : getNoteName(note.midi, song.key);
    return (
      <Choice
        key={note.id}
        className={[
          styles.note, isSelected ? styles.selected : '', focus === 'melody' || isPlaying ? styles.active : '',
          lanes.melody.isMuted ? styles.muted : pastClass(start + note.length),
        ].join(' ')}
        label={`${name}${isTied ? ', tied' : ''}, ${bar(start)}`}
        isPressed={isSelected}
        onChoose={() => onSelectNote(note.id)}
      >
        <rect
          className={position ? styles.hit : `${styles.hit} ${styles.restBox}`}
          x={x} y={staffs.isShared ? y - 14 : staffs.melody - 12} width={blockWidth}
          height={staffs.isShared ? 28 : gap * GAPS + 24} rx={6}
        />
        {!showsStems && position && (
          <path className={styles.ring} d={`M${center + halfWidth + 2} ${y}H${Math.max(center + halfWidth + 3, x + blockWidth - 3)}`} />
        )}
        {position && !isTag && renderNumber(center, y, text, styles.noteNumber)}
        {isTag && (
          <>
            <rect className={styles.tag} x={center - halfWidth} y={y - half} width={halfWidth * 2} height={half * 2} rx={4} />
            <text className={styles.tagNumber} x={center} y={y + fontSize * 0.36} textAnchor="middle" fontSize={fontSize}>{text}</text>
          </>
        )}
      </Choice>
    );
  };

  /** Tapping an empty place in the chord staff selects that beat */
  const handleFreePlace = (event: MouseEvent<SVGRectElement>) => {
    const { left } = event.currentTarget.getBoundingClientRect();
    onSelectChordSlot(getFreePlace(song, (event.clientX - left) / TIMELINE_STEP_WIDTH));
  };

  return (
    <svg className={styles.tab} width={width} height={TAB_HEIGHT} role="group" aria-label="Tablature">
      {staffs.chords !== null && (
        <rect
          className={styles.hit} x={TAB_PAD} y={staffs.names - 15} width={length * TIMELINE_STEP_WIDTH}
          height={staffs.chords + gap * GAPS + 24 - staffs.names} onClick={handleFreePlace}
        />
      )}
      {tops.map((top) => STRINGS.map((string) => (
        <path key={`${top}-${string}`} className={styles.string} d={`M${TAB_PAD - 6} ${getStringY(top, gap, string)}H${width - 10}`} />
      )))}
      {Array.from({ length: Math.floor(length / barLength) + 1 }, (_, i) => i * barLength).map((time) => (
        <Fragment key={time}>
          {time < length && <text className={styles.barNumber} x={getX(time) + 2} y={11}>{time / barLength + 1}</text>}
          {tops.map((top) => <path key={top} className={styles.barLine} d={`M${getX(time)} ${top}v${gap * GAPS}`} />)}
        </Fragment>
      ))}
      {showsChords && chords.map(renderChord)}
      {showsMelody && timedMelody.map(renderNote)}
      {showsMelody && rhythms.map((rhythm) => (showsStems || rhythm.isRest) && (
        <g key={rhythm.id} className={`${styles.rhythm} ${lanes.melody.isMuted ? styles.muted : ''}`}>
          <Rhythm rhythm={rhythm} staffs={staffs} />
        </g>
      ))}
    </svg>
  );
}
