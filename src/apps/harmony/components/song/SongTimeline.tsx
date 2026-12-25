/**
 * SongTimeline - Melody and chords as two lanes on one scrolling timeline
 *
 * Fits the header zone every mode shares, so the neck never moves. A lane on its own fills
 * the height with bigger cards.
 */

import { useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import type { CSSProperties, MouseEvent, Ref } from 'react';
import { TIMELINE_STEP_WIDTH } from '../../config/constants';
import { getChordName, getChordNumeral } from '../../lib/chord-labels';
import { insertChord } from '../../lib/chord-edit';
import {
  getBarLength,
  getBeatLength,
  getDefaultChordLength,
  getSongLength,
  getTimedMelody,
  isChordTied,
  isNoteTied,
} from '../../lib/song-timeline';
import { getNoteName } from '../../lib/note-names';
import type { LaneState } from '../../store/useSongStore';
import type { Lane, Song } from '../../types/song';
import { useBlockDrag } from '../../hooks/useBlockDrag';
import type { BlockDrag } from '../../lib/block-drag';
import styles from './SongTimeline.module.css';

/** Keep the playhead this far into the view (0 = left edge, 1 = right edge) */
const FOLLOW_START = 0.15;
const FOLLOW_END = 0.8;

/** Keep a selected note clear of the faded edges, in px */
const EDGE_ROOM = 30;

export interface SongTimelineHandle {
  /** Move the playhead, or hide it with null. Skips React, as it runs every frame */
  setPosition: (position: number | null) => void;
}

interface SongTimelineProps {
  song: Song;
  selectedNoteId: string | null;
  selectedChordId: string | null;
  isPlaying: boolean;
  /** Changes when another song opens, which scrolls back to the start */
  openCount: number;
  lanes: Record<Lane, LaneState>;
  focus: Lane;
  /** Empty space for the next note, or null to hide it */
  slot: { index: number; length: number; isSelected: boolean } | null;
  /** Empty space for the next chord, or null to hide it */
  chordSlot: { start: number; length: number; isSelected: boolean } | null;
  onSelectNote: (noteId: string) => void;
  onSelectSlot: () => void;
  onSelectChord: (chordId: string) => void;
  onSelectChordSlot: (start: number) => void;
  /** A block was dragged and let go */
  onDrag: (drag: BlockDrag) => void;
  ref?: Ref<SongTimelineHandle>;
}

/** Shorter chords only have room for their name, in sixteenth notes */
const NUMERAL_MIN_LENGTH = 5;

/** Stands in for the slot among the notes and chords */
const SLOT_ID = 'slot';

const place = (start: number, length: number): CSSProperties => ({
  left: start * TIMELINE_STEP_WIDTH,
  width: length * TIMELINE_STEP_WIDTH,
});

export function SongTimeline({
  song: openSong,
  selectedNoteId,
  selectedChordId,
  isPlaying,
  openCount,
  lanes,
  focus,
  slot: openSlot,
  chordSlot: openChordSlot,
  onSelectNote,
  onSelectSlot,
  onSelectChord,
  onSelectChordSlot,
  onDrag,
  ref,
}: SongTimelineProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const playheadRef = useRef<HTMLDivElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const [scroll, setScroll] = useState({ left: 0, visible: 1 });
  const { drag, offset, width, preview, start: startDrag, swallowClick } = useBlockDrag({
    song: openSong, scrollRef, gridRef, isDisabled: isPlaying, onDrop: onDrag,
  });

  // While dragging, show the song as it would be. The empty places would only be in the way
  const isDragging = drag !== null;
  const song = useMemo(() => (preview ? { ...openSong, ...preview } : openSong), [openSong, preview]);
  const slot = isDragging ? null : openSlot;
  const chordSlot = isDragging ? null : openChordSlot;

  // Draw the slot as if it were a note, so everything after it shows where it will end up
  const slotIndex = slot?.index;
  const slotLength = slot?.length;
  const melody = useMemo(() => {
    if (slotIndex === undefined || slotLength === undefined) return song.melody;
    const next = [...song.melody];
    next.splice(slotIndex, 0, { id: SLOT_ID, midi: null, length: slotLength });
    return next;
  }, [song.melody, slotIndex, slotLength]);

  // Without a melody, later chords show where the slot will move them. Under one, nothing moves
  const chords = useMemo(() => {
    if (!chordSlot) return song.chords;
    const { start, length } = chordSlot;
    const empty = { start, length, root: '', quality: '', voicingIndex: 0 };
    return song.melody.length
      ? [...song.chords, { ...empty, id: SLOT_ID }]
      : insertChord(song.chords, empty, false, SLOT_ID).chords;
  }, [song.chords, song.melody.length, chordSlot]);

  const showsMelody = lanes.melody.isAdded && lanes.melody.isShown;
  const showsChords = lanes.chords.isAdded && lanes.chords.isShown;
  const isSingle = !(showsMelody && showsChords);
  const shownLength = getSongLength({
    ...song, melody: showsMelody ? melody : song.melody, chords: showsChords ? chords : song.chords,
  });
  const barLength = getBarLength(song.timeSignature);
  // Room to drag past the end, and never narrower than it was, so nothing jumps
  const songLength = isDragging ? Math.max(width / TIMELINE_STEP_WIDTH, shownLength + barLength) : shownLength;
  const beatLength = getBeatLength(song.timeSignature);
  const timedMelody = useMemo(() => getTimedMelody(melody), [melody]);

  const updateScroll = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    setScroll({ left: el.scrollLeft / el.scrollWidth, visible: el.clientWidth / el.scrollWidth });
  }, []);

  // New song: back to the start
  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollLeft = 0;
    updateScroll();
  }, [openCount, updateScroll]);

  useEffect(updateScroll, [songLength, updateScroll]);

  // Keep the selected note or chord in view while editing
  const selectedNote = timedMelody.find(({ note }) => note.id === (slot?.isSelected ? SLOT_ID : selectedNoteId));
  const selectedChord = chords.find((c) => c.id === (chordSlot?.isSelected ? SLOT_ID : selectedChordId));
  const selected = focus === 'melody'
    ? selectedNote && { start: selectedNote.start, length: selectedNote.note.length }
    : selectedChord;
  const selectedStart = selected?.start;
  const selectedEnd = selected && selected.start + selected.length;
  useEffect(() => {
    const el = scrollRef.current;
    if (!el || isPlaying || isDragging || selectedStart === undefined || selectedEnd === undefined) return;
    const left = selectedStart * TIMELINE_STEP_WIDTH;
    const right = selectedEnd * TIMELINE_STEP_WIDTH;
    if (left < el.scrollLeft + EDGE_ROOM || right > el.scrollLeft + el.clientWidth - EDGE_ROOM) {
      el.scrollTo({ left: left - el.clientWidth / 2, behavior: 'smooth' });
    }
  }, [selectedStart, selectedEnd, isPlaying, isDragging]);

  useEffect(() => {
    window.addEventListener('resize', updateScroll);
    return () => window.removeEventListener('resize', updateScroll);
  }, [updateScroll]);

  useImperativeHandle(ref, () => ({
    setPosition: (position) => {
      const playhead = playheadRef.current;
      const el = scrollRef.current;
      if (!playhead || !el) return;
      playhead.hidden = position === null;
      if (position === null) return;
      const x = position * TIMELINE_STEP_WIDTH;
      playhead.style.transform = `translateX(${x}px)`;
      const visibleX = x - el.scrollLeft;
      if (visibleX < 0 || visibleX > el.clientWidth * FOLLOW_END) {
        el.scrollLeft = x - el.clientWidth * FOLLOW_START;
      }
    },
  }), []);

  /** Tapping an empty place in the chord lane selects that beat */
  const handleChordLane = (event: MouseEvent<HTMLDivElement>) => {
    const time = (event.clientX - event.currentTarget.getBoundingClientRect().left) / TIMELINE_STEP_WIDTH;
    const beat = getDefaultChordLength(song.timeSignature);
    const before = song.chords.filter((c) => c.start <= time).at(-1);
    onSelectChordSlot(Math.max(before ? before.start + before.length : 0, Math.floor(time / beat) * beat));
  };

  const laneClass = (lane: Lane) => [
    lane === 'melody' ? styles.note : styles.chord,
    lanes[lane].isMuted ? styles.muted : '',
    focus === lane ? styles.active : '',
  ].filter(Boolean).join(' ');

  const isHeld = (lane: Lane, id: string) => (isDragging
    ? drag.lane === lane && drag.id === id
    : focus === lane && id === (lane === 'melody' ? selectedNoteId : selectedChordId));

  /** The selected block has a handle on its right edge */
  const renderHandle = (lane: Lane, id: string) => isHeld(lane, id) && !isPlaying && (
    <i className={styles.handle} onPointerDown={(e) => startDrag(e, lane, id, 'stretch', true)} />
  );

  const canScroll = scroll.visible < 0.999;
  const fadeLeft = canScroll && scroll.left > 0.005;
  const fadeRight = canScroll && scroll.left + scroll.visible < 0.995;

  return (
    <div className={`${styles.timeline} ${isSingle ? styles.single : ''}`}>
      <div
        ref={scrollRef}
        className={`${styles.scroller} ${fadeLeft ? styles.fadeLeft : ''} ${fadeRight ? styles.fadeRight : ''}`}
        onScroll={updateScroll}
      >
        <div
          ref={gridRef}
          className={`${styles.grid} ${isDragging ? styles.dragging : ''}`}
          style={{ width: songLength * TIMELINE_STEP_WIDTH, ...(isDragging ? { marginLeft: offset } : {}) }}
          onClickCapture={swallowClick}
        >
          {Array.from({ length: songLength / beatLength }, (_, i) => i * beatLength).map((time) => (
            <div
              key={time}
              className={time % barLength === 0 ? styles.bar : styles.beat}
              style={{ left: time * TIMELINE_STEP_WIDTH }}
            >
              {time % barLength === 0 && time / barLength + 1}
            </div>
          ))}
          {showsMelody && timedMelody.map(({ note, start }, index) => {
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
                {renderHandle('melody', note.id)}
              </button>
            );
          })}
          {showsChords && <div className={`${styles.lane} ${styles.chord}`} onClick={handleChordLane} />}
          {showsChords && chords.map((chord, index) => {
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
                {renderHandle('chords', chord.id)}
              </button>
            );
          })}
          <div ref={playheadRef} className={styles.playhead} hidden />
        </div>
      </div>
      {canScroll && (
        <div className={styles.progress} aria-hidden="true">
          <div style={{ left: `${scroll.left * 100}%`, width: `${scroll.visible * 100}%` }} />
        </div>
      )}
    </div>
  );
}
