/**
 * useShownSong - The song as it is drawn: with a drag applied, and the empty slots in place
 */

import { useMemo } from 'react';
import { insertChord } from '../lib/chord-edit';
import { getSongLength, getTimedMelody } from '../lib/song-timeline';
import type { LaneState } from '../store/useSongStore';
import type { Lane, Song } from '../types/song';

/** Stands in for the slot among the notes and chords */
export const SLOT_ID = 'slot';

export interface ShownNoteSlot { index: number; length: number; isSelected: boolean }
export interface ShownChordSlot { start: number; length: number; isSelected: boolean }

interface UseShownSongOptions {
  song: Song;
  /** The notes and chords as a drag would leave them */
  preview: Pick<Song, 'melody' | 'chords'> | null;
  lanes: Record<Lane, LaneState>;
  focus: Lane;
  selectedNoteId: string | null;
  selectedChordId: string | null;
  slot: ShownNoteSlot | null;
  chordSlot: ShownChordSlot | null;
}

export function useShownSong({
  song: openSong, preview, lanes, focus, selectedNoteId, selectedChordId, slot: openSlot, chordSlot: openChordSlot,
}: UseShownSongOptions) {
  const song = useMemo(() => (preview ? { ...openSong, ...preview } : openSong), [openSong, preview]);
  // While dragging, the empty places would only be in the way
  const slot = preview ? null : openSlot;
  const chordSlot = preview ? null : openChordSlot;

  // Draw the slot as if it were a note, so everything after it shows where it will end up
  const slotIndex = slot?.index;
  const slotLength = slot?.length;
  const melody = useMemo(() => {
    if (slotIndex === undefined || slotLength === undefined) return song.melody;
    const next = [...song.melody];
    next.splice(slotIndex, 0, { id: SLOT_ID, midi: null, length: slotLength });
    return next;
  }, [song.melody, slotIndex, slotLength]);
  const timedMelody = useMemo(() => getTimedMelody(melody), [melody]);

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
  const length = getSongLength({
    ...song, melody: showsMelody ? melody : song.melody, chords: showsChords ? chords : song.chords,
  });

  // What to keep in view while editing
  const selectedNote = timedMelody.find(({ note }) => note.id === (slot?.isSelected ? SLOT_ID : selectedNoteId));
  const selectedChord = chords.find((c) => c.id === (chordSlot?.isSelected ? SLOT_ID : selectedChordId));
  const selected = focus === 'melody'
    ? selectedNote && { start: selectedNote.start, length: selectedNote.note.length }
    : selectedChord;

  return {
    song, timedMelody, melody, chords, slot, chordSlot, showsMelody, showsChords,
    isSingle: !(showsMelody && showsChords),
    length,
    selectedStart: selected?.start,
    selectedEnd: selected && selected.start + selected.length,
  };
}

export type ShownSong = ReturnType<typeof useShownSong>;
