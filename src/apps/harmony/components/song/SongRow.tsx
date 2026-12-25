/**
 * SongRow - Bars, notes and chords for one stretch of the song
 *
 * The scrolling timeline is a single row. With the neck hidden, the song is several.
 */

import type { CSSProperties, MouseEvent } from 'react';
import { SLOT_ID } from '../../hooks/useShownSong';
import type { ShownChordSlot, ShownNoteSlot, ShownSong } from '../../hooks/useShownSong';
import type { StartDrag } from '../../hooks/useBlockDrag';
import type { BlockDrag } from '../../lib/block-drag';
import { getChordName, getChordNumeral } from '../../lib/chord-labels';
import { getNoteName } from '../../lib/note-names';
import { getBarLength, getBeatLength, getDefaultChordLength, isChordTied, isNoteTied } from '../../lib/song-timeline';
import type { LaneState } from '../../store/useSongStore';
import type { Lane, Song } from '../../types/song';
import styles from './SongTimeline.module.css';

/** What both views of the song take */
export interface SongViewProps {
  song: Song;
  selectedNoteId: string | null;
  selectedChordId: string | null;
  isPlaying: boolean;
  /** Changes when another song opens, which scrolls back to the start */
  openCount: number;
  lanes: Record<Lane, LaneState>;
  focus: Lane;
  /** Empty space for the next note, or null to hide it */
  slot: ShownNoteSlot | null;
  /** Empty space for the next chord, or null to hide it */
  chordSlot: ShownChordSlot | null;
  onSelectNote: (noteId: string) => void;
  onSelectSlot: () => void;
  onSelectChord: (chordId: string) => void;
  onSelectChordSlot: (start: number) => void;
  /** A block was dragged and let go */
  onDrag: (drag: BlockDrag) => void;
}

export interface SongTimelineHandle {
  /** Move the playhead, or hide it with null. Skips React, as it runs every frame */
  setPosition: (position: number | null) => void;
}

interface SongRowProps extends Pick<
  SongViewProps,
  'selectedNoteId' | 'selectedChordId' | 'isPlaying' | 'lanes' | 'focus' | 'onSelectNote' | 'onSelectSlot' | 'onSelectChord' | 'onSelectChordSlot'
> {
  shown: ShownSong;
  /** The stretch to draw, in sixteenth notes */
  from: number;
  to: number;
  drag: BlockDrag | null;
  startDrag: StartDrag;
}

/** Shorter chords only have room for their name, in sixteenth notes */
const NUMERAL_MIN_LENGTH = 5;

/** The handle reaches over the next block. A tap there, rather than a drag, is meant for that block */
function tapThrough(event: MouseEvent<HTMLElement>) {
  event.stopPropagation();
  const own = event.currentTarget.parentElement;
  const under = document.elementsFromPoint(event.clientX, event.clientY)
    .map((element) => element.closest('button'))
    .find((button) => button && button !== own && button.parentElement === own?.parentElement);
  under?.click();
}

export function SongRow({
  shown, from, to, drag, startDrag, selectedNoteId, selectedChordId, isPlaying, lanes, focus,
  onSelectNote, onSelectSlot, onSelectChord, onSelectChordSlot,
}: SongRowProps) {
  const { song, melody, timedMelody, chords, slot, chordSlot, showsMelody, showsChords, isSingle } = shown;
  const barLength = getBarLength(song.timeSignature);
  const beatLength = getBeatLength(song.timeSignature);

  const isInRow = (start: number, length: number) => start < to && start + length > from;
  const place = (start: number, length: number): CSSProperties => {
    const left = Math.max(start, from);
    const right = Math.min(start + length, to);
    return { left: `${((left - from) / (to - from)) * 100}%`, width: `${((right - left) / (to - from)) * 100}%` };
  };
  /** A block that goes on in the next row, or comes from the one before */
  const cutClass = (start: number, length: number) =>
    `${start < from ? styles.cutLeft : ''} ${start + length > to ? styles.cutRight : ''}`.trim();

  /** Tapping an empty place in the chord lane selects that beat */
  const handleChordLane = (event: MouseEvent<HTMLDivElement>) => {
    const { left, width } = event.currentTarget.getBoundingClientRect();
    const time = from + ((event.clientX - left) / width) * (to - from);
    const beat = getDefaultChordLength(song.timeSignature);
    const before = song.chords.filter((c) => c.start <= time).at(-1);
    onSelectChordSlot(Math.max(before ? before.start + before.length : 0, Math.floor(time / beat) * beat));
  };

  const laneClass = (lane: Lane) => [
    lane === 'melody' ? styles.note : styles.chord,
    lanes[lane].isMuted ? styles.muted : '',
    focus === lane ? styles.active : '',
  ].filter(Boolean).join(' ');

  const isHeld = (lane: Lane, id: string) => (drag
    ? drag.lane === lane && drag.id === id
    : focus === lane && id === (lane === 'melody' ? selectedNoteId : selectedChordId));

  /** The selected block has a handle on its right edge */
  const renderHandle = (lane: Lane, id: string) => isHeld(lane, id) && !isPlaying && (
    <i
      className={styles.handle}
      onPointerDown={(e) => startDrag(e, lane, id, 'stretch', true)}
      onClick={tapThrough}
    />
  );

  return (
    <>
      {Array.from({ length: (to - from) / beatLength }, (_, i) => from + i * beatLength).map((time) => (
        <div
          key={time}
          className={time % barLength === 0 ? styles.bar : styles.beat}
          style={{ left: `${((time - from) / (to - from)) * 100}%` }}
        >
          {time % barLength === 0 && time / barLength + 1}
        </div>
      ))}
      {showsMelody && timedMelody.map(({ note, start }, index) => {
        if (!isInRow(start, note.length)) return null;
        if (note.id === SLOT_ID) {
          return (
            <button
              key={note.id}
              className={`${styles.block} ${laneClass('melody')} ${styles.slot} ${slot?.isSelected ? styles.slotSelected : ''}`}
              style={place(start, note.length)}
              aria-label={`Next note, bar ${Math.floor(start / barLength) + 1}`}
              aria-pressed={slot?.isSelected}
              onClick={onSelectSlot}
            >
              <span>+</span>
            </button>
          );
        }
        const name = note.midi === null ? null : getNoteName(note.midi, song.key);
        const isTied = isNoteTied(melody, index);
        return (
          <button
            key={note.id}
            className={[
              styles.block,
              laneClass('melody'),
              cutClass(start, note.length),
              name ? '' : styles.rest,
              isTied ? styles.tied : '',
              note.id === selectedNoteId ? styles.selected : '',
              isHeld('melody', note.id) ? styles.held : '',
              isPlaying && note.id === selectedNoteId ? styles.playing : '',
            ].filter(Boolean).join(' ')}
            style={place(start, note.length)}
            aria-label={`${name ?? 'Rest'}${isTied ? ', tied' : ''}, bar ${Math.floor(start / barLength) + 1}`}
            aria-pressed={note.id === selectedNoteId}
            onPointerDown={(e) => startDrag(e, 'melody', note.id, 'move', isHeld('melody', note.id))}
            onClick={() => onSelectNote(note.id)}
          >
            <span>
              {isSingle ? <b>{name}</b> : name}
            </span>
            {start + note.length <= to && renderHandle('melody', note.id)}
          </button>
        );
      })}
      {showsChords && <div className={`${styles.lane} ${styles.chord}`} onClick={handleChordLane} />}
      {showsChords && chords.map((chord, index) => {
        if (!isInRow(chord.start, chord.length)) return null;
        if (chord.id === SLOT_ID) {
          return (
            <button
              key={chord.id}
              className={`${styles.block} ${laneClass('chords')} ${styles.slot} ${chordSlot?.isSelected ? styles.slotSelected : ''}`}
              style={place(chord.start, chord.length)}
              aria-label={`Next chord, bar ${Math.floor(chord.start / barLength) + 1}`}
              aria-pressed={chordSlot?.isSelected}
              onClick={() => onSelectChordSlot(chord.start)}
            >
              <span>+</span>
            </button>
          );
        }
        const isTied = isChordTied(chords, index);
        const numeral = getChordNumeral(chord.root, chord.quality, song.key);
        const name = getChordName(chord.root, chord.quality);
        return (
          <button
            key={chord.id}
            className={[
              styles.block,
              laneClass('chords'),
              cutClass(chord.start, chord.length),
              isTied ? styles.tied : '',
              chord.id === selectedChordId ? styles.selected : '',
              isHeld('chords', chord.id) ? styles.held : '',
              isPlaying && chord.id === selectedChordId ? styles.playing : '',
            ].filter(Boolean).join(' ')}
            style={place(chord.start, chord.length)}
            aria-label={`${name}${isTied ? ', tied' : ''}, bar ${Math.floor(chord.start / barLength) + 1}`}
            aria-pressed={chord.id === selectedChordId}
            onPointerDown={(e) => startDrag(e, 'chords', chord.id, 'move', isHeld('chords', chord.id))}
            onClick={() => onSelectChord(chord.id)}
          >
            {isSingle ? (
              <span>
                <b>{numeral || chord.root}</b>
                <em>{chord.root}</em>
                <small>{chord.quality}</small>
              </span>
            ) : (
              <span>
                {name} {chord.length >= NUMERAL_MIN_LENGTH && <small>{numeral}</small>}
              </span>
            )}
            {chord.start + chord.length <= to && renderHandle('chords', chord.id)}
          </button>
        );
      })}
    </>
  );
}
