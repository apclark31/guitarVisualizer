/**
 * TabRow - The song as tablature: a melody staff and a chord staff, or both on one
 *
 * Takes the place of SongRow inside the tall timeline. While a melody note is edited, its staff
 * grows so every string is easy to hit, and the chords shrink to their names. Drawn in SVG,
 * `TAB_HEIGHT` tall.
 */

import { Fragment, useEffect, useMemo, useRef } from 'react';
import type { KeyboardEvent, MouseEvent, PointerEvent as ReactPointerEvent, ReactNode } from 'react';
import { Note } from '@tonaljs/tonal';
import { getIntervalColor } from '../../../../shared/config/theme';
import type { StringIndex, TabRhythmStyle, TabTracks } from '../../../../shared/types';
import { getNumberOffset, TAB_PAD } from '../../config/constants';
import { SLOT_ID } from '../../hooks/useShownSong';
import type { ShownSong } from '../../hooks/useShownSong';
import { getFreePlace } from '../../lib/chord-edit';
import { getChordName, getChordNumeral } from '../../lib/chord-labels';
import { getHandPositions } from '../../lib/hand-positions';
import { getNoteName } from '../../lib/note-names';
import { getBarLength, isChordTied, isNoteTied } from '../../lib/song-timeline';
import { getTabRhythm } from '../../lib/tab-rhythm';
import type { TabRhythm } from '../../lib/tab-rhythm';
import { getChordFrets } from '../../store/useSongStore';
import type { ChordBlock, NeckPosition } from '../../types/song';
import type { SongViewProps } from './SongRow';
import styles from './TabRow.module.css';

/** What the string cells and dragging do. Only there while the melody is being edited */
export interface TabEditing {
  /** String the next note goes on */
  cursorString: number;
  /** Where the selected note, or the next one, would go on this string */
  getPlace: (string: number) => NeckPosition | null;
  onString: (string: number) => void;
  onFretStep: (direction: 1 | -1) => void;
  /** A drag is one step to undo */
  onDragStart: () => void;
  onDragEnd: () => void;
}

export interface TabOptions {
  tracks: TabTracks;
  rhythm: TabRhythmStyle;
  tuning: readonly string[];
  /** Where each melody note is played, by id */
  positions: ReadonlyMap<string, NeckPosition>;
  /** Width of a sixteenth note, in px */
  stepWidth: number;
  editing: TabEditing | null;
}

const TAB_HEIGHT = 290;
const RULER = 18;
const STRINGS = [0, 1, 2, 3, 4, 5] as const;
const GAPS = STRINGS.length - 1;
/** Shorter chords only have room for their name, in sixteenth notes */
const NUMERAL_MIN_LENGTH = 6;
/** Room for the hand positions, above the staff that is being edited */
const HANDS = 20;
/** Chord names below it */
const CHORD_STRIP = 24;
/** Sideways movement for one step of the fret, and movement before a press is a drag, in px */
const FRET_DRAG = 26;
const DRAG_THRESHOLD = 6;
/** Turns of the wheel for one step, in px */
const WHEEL_STEP = 40;
/** Narrow notes still get a column this wide to hit */
const MIN_COLUMN = 26;
/** Shorter hand positions have no room for their label, in px */
const HAND_LABEL_MIN = 62;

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

function getStaffs(showsMelody: boolean, showsChords: boolean, tracks: TabTracks, isEditing: boolean): Staffs {
  if (isEditing) {
    const melody = RULER + HANDS + 16;
    const gap = (TAB_HEIGHT - melody - 28 - 34) / GAPS;
    return { gap, melody, chords: null, names: 0, stems: melody + gap * GAPS + 17, stemLength: 13, isShared: false };
  }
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

const getStringY = (top: number, gap: number, string: number) => top + (GAPS - string) * gap;

/** String names at the left edge, which stay put while the song scrolls */
export function TabStringNames({ shown, tab }: { shown: ShownSong; tab: TabOptions }) {
  const staffs = getStaffs(shown.showsMelody, shown.showsChords, tab.tracks, tab.editing !== null);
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
        // Once chosen, these keys belong to the shortcuts (useTabHotkeys)
        if (isPressed || (event.key !== 'Enter' && event.key !== ' ')) return;
        event.preventDefault();
        onChoose();
      }}
    >
      {children}
    </g>
  );
}

/** Stem, beams and dot of one note, or its rest sign */
function Rhythm({ rhythm, staffs, getCenter }: { rhythm: TabRhythm; staffs: Staffs; getCenter: (time: number) => number }) {
  const { start, isRest, value, beams } = rhythm;
  const x = getCenter(start);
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
          d={`M${x - 0.8} ${bottom - level * 5}H${end === null ? x + 7 : getCenter(end) + 0.8}`}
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
  const { tracks, tuning, positions, stepWidth, editing } = tab;
  const numberOffset = getNumberOffset(stepWidth);
  const getX = (time: number) => TAB_PAD + time * stepWidth;
  const staffs = getStaffs(showsMelody, showsChords, tracks, editing !== null);
  const { gap } = staffs;
  const barLength = getBarLength(song.timeSignature);
  const isSmall = gap < 20;
  const fontSize = isSmall ? 13 : 16;
  const width = getX(length) + 10;
  const tops = [...new Set([staffs.melody, staffs.chords].filter((top) => top !== null))];
  const showsStems = tab.rhythm === 'stems';

  const svgRef = useRef<SVGSVGElement>(null);
  const isDraggingRef = useRef(false);
  // Handlers outlive a render during a drag or a turn of the wheel
  const editingRef = useRef(editing);
  useEffect(() => {
    editingRef.current = editing;
  });

  // Both have to be able to stop the page from scrolling, which React's own listeners can't
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    let turned = 0;
    const keepStill = (e: TouchEvent) => {
      if (isDraggingRef.current && e.cancelable) e.preventDefault();
    };
    const onWheel = (e: WheelEvent) => {
      const isOnNote = e.target instanceof Element && e.target.closest('[data-editing-note]');
      if (!isOnNote || e.ctrlKey || Math.abs(e.deltaX) >= Math.abs(e.deltaY)) return;
      e.preventDefault();
      e.stopPropagation();
      turned += e.deltaMode === WheelEvent.DOM_DELTA_LINE ? e.deltaY * WHEEL_STEP : e.deltaY;
      if (Math.abs(turned) < WHEEL_STEP) return;
      editingRef.current?.onFretStep(turned < 0 ? 1 : -1);
      turned = 0;
    };
    svg.addEventListener('touchmove', keepStill, { passive: false });
    svg.addEventListener('wheel', onWheel, { passive: false });
    return () => {
      svg.removeEventListener('touchmove', keepStill);
      svg.removeEventListener('wheel', onWheel);
    };
  }, []);

  const isEditing = editing !== null;
  const hands = useMemo(
    () => (isEditing ? getHandPositions(timedMelody.filter(({ note }) => note.id !== SLOT_ID), positions) : []),
    [isEditing, timedMelody, positions]
  );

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

  /** Up and down picks the string, sideways the fret. Whichever way the drag went first */
  const startDrag = (event: ReactPointerEvent, startString: number) => {
    if (!editing || event.button !== 0) return;
    event.stopPropagation();
    const { pointerId, clientX, clientY } = event;
    isDraggingRef.current = true;
    let direction: 'string' | 'fret' | null = null;
    let string = startString;
    let steps = 0;
    const move = (e: PointerEvent) => {
      if (e.pointerId !== pointerId) return;
      const dx = e.clientX - clientX;
      const dy = e.clientY - clientY;
      if (!direction) {
        if (Math.hypot(dx, dy) < DRAG_THRESHOLD) return;
        direction = Math.abs(dy) >= Math.abs(dx) ? 'string' : 'fret';
        editingRef.current?.onDragStart();
      }
      if (direction === 'string') {
        const next = Math.max(0, Math.min(GAPS, startString - Math.round(dy / gap)));
        if (next === string || !editingRef.current?.getPlace(next)) return;
        string = next;
        editingRef.current.onString(next);
        return;
      }
      const wanted = Math.round(dx / FRET_DRAG);
      if (wanted === steps) return;
      const by = wanted > steps ? 1 : -1;
      steps += by;
      editingRef.current?.onFretStep(by);
    };
    const end = (e: PointerEvent) => {
      if (e.pointerId !== pointerId) return;
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', end);
      window.removeEventListener('pointercancel', end);
      isDraggingRef.current = false;
      if (direction) editingRef.current?.onDragEnd();
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
  };

  const renderChord = (chord: ChordBlock, index: number) => {
    if (editing) {
      if (chord.id === SLOT_ID) return null;
      const label = getChordName(chord.root, chord.quality);
      return (
        <Choice key={chord.id} className={styles.chord} label={`${label}, ${bar(chord.start)}`} isPressed={false} onChoose={() => onSelectChord(chord.id)}>
          <rect className={styles.box} x={getX(chord.start) + 1} y={TAB_HEIGHT - CHORD_STRIP - 2} width={Math.max(4, chord.length * stepWidth - 3)} height={CHORD_STRIP} rx={7} />
          {!isChordTied(chords, index) && <text className={styles.name} x={getX(chord.start) + 8} y={TAB_HEIGHT - 9}>{label}</text>}
        </Choice>
      );
    }
    if (staffs.chords === null) return null;
    const x = getX(chord.start);
    const top = staffs.names - 15;
    const bottom = staffs.chords + gap * GAPS + 9;
    const box = { x: x + 1, y: top, width: Math.max(4, chord.length * stepWidth - 3), height: bottom - top, rx: 8 };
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
              const center = x + numberOffset;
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
    const blockWidth = note.length * stepWidth;
    // Drawn by renderEditing, on top of the rest
    if (editing && (slot?.isSelected ? note.id === SLOT_ID : note.id === selectedNoteId)) return null;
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
    const center = x + numberOffset;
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

  /** Everything about the note being edited: its strings, where else it could go, and dragging */
  const renderEditing = () => {
    if (!editing || staffs.melody === null) return null;
    const top = staffs.melody;
    const isNew = Boolean(slot?.isSelected);
    const timed = timedMelody.find(({ note }) => note.id === (isNew ? SLOT_ID : selectedNoteId));
    if (!timed) return null;
    const position = isNew ? undefined : positions.get(timed.note.id);
    const x = getX(timed.start);
    const center = x + numberOffset;
    const columnWidth = Math.max(MIN_COLUMN, timed.note.length * stepWidth);
    return (
      <g>
        <rect
          className={`${styles.column} ${isNew ? styles.newColumn : ''}`}
          x={x + 1} y={top - 14} width={columnWidth - 3} height={gap * GAPS + 28} rx={9}
        />
        {!position && (
          <rect className={styles.cursor} x={x + 3} y={getStringY(top, gap, editing.cursorString) - gap / 2} width={columnWidth - 7} height={gap} rx={6} />
        )}
        {STRINGS.map((string) => {
          if (string === position?.stringIndex) return null;
          const place = editing.getPlace(string);
          const y = getStringY(top, gap, string);
          return (
            <Fragment key={string}>
              {place && (
                <>
                  <rect className={styles.option} x={center - 11} y={y - 11} width={22} height={22} rx={5} />
                  <text className={styles.optionNumber} x={center} y={y + 4.5} textAnchor="middle" fontSize={13}>{place.fret}</text>
                </>
              )}
              <rect
                className={place ? styles.cell : styles.noCell}
                data-string={string}
                x={x} y={y - gap / 2} width={columnWidth} height={gap}
                onClick={(event) => {
                  event.stopPropagation();
                  if (place) editing.onString(string);
                }}
              />
            </Fragment>
          );
        })}
        {position && (
          <g data-editing-note className={styles.editingNote} onPointerDown={(event) => startDrag(event, position.stringIndex)}>
            <rect className={styles.hit} x={x} y={getStringY(top, gap, position.stringIndex) - gap / 2} width={columnWidth} height={gap} />
            <rect
              className={styles.editingTag} x={center - (position.fret > 9 ? 15 : 13)} y={getStringY(top, gap, position.stringIndex) - 13}
              width={position.fret > 9 ? 30 : 26} height={26} rx={5}
            />
            <text className={styles.sounding} x={center} y={getStringY(top, gap, position.stringIndex) + fontSize * 0.36} textAnchor="middle" fontSize={fontSize}>
              {position.fret}
            </text>
          </g>
        )}
      </g>
    );
  };

  /** Tapping an empty place in the chord staff selects that beat */
  const handleFreePlace = (event: MouseEvent<SVGRectElement>) => {
    const { left } = event.currentTarget.getBoundingClientRect();
    onSelectChordSlot(getFreePlace(song, (event.clientX - left) / stepWidth));
  };

  return (
    <svg ref={svgRef} className={styles.tab} width={width} height={TAB_HEIGHT} role="group" aria-label="Tablature">
      {staffs.chords !== null && (
        <rect
          className={styles.hit} x={TAB_PAD} y={staffs.names - 15} width={length * stepWidth}
          height={staffs.chords + gap * GAPS + 24 - staffs.names} onClick={handleFreePlace}
        />
      )}
      {hands.map(({ low, high, start, end }, i) => (
        <g key={start}>
          <rect
            className={`${styles.hand} ${i % 2 ? styles.otherHand : ''}`}
            x={getX(start)} y={RULER} width={(end - start) * stepWidth - 2} height={(staffs.melody ?? 0) + gap * GAPS + 8 - RULER} rx={6}
          />
          {(end - start) * stepWidth > HAND_LABEL_MIN && (
            <text className={styles.handLabel} x={getX(start) + 7} y={RULER + 14}>{low === high ? `Fret ${low}` : `Frets ${low}–${high}`}</text>
          )}
        </g>
      ))}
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
          <Rhythm rhythm={rhythm} staffs={staffs} getCenter={(time) => getX(time) + numberOffset} />
        </g>
      ))}
      {renderEditing()}
    </svg>
  );
}
