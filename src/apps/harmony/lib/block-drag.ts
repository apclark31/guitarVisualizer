/**
 * Dragging a note or chord on the timeline
 *
 * Pure functions, so the timeline can show the result while dragging and the store can keep
 * exactly that on release.
 */

import { TIMELINE_DRAG } from '../config/constants';
import type { Lane, Song } from '../types/song';
import { moveChord, setChordLength } from './chord-edit';
import { moveNote, setLength } from './melody-edit';
import { getTimedMelody } from './song-timeline';

export interface BlockDrag {
  lane: Lane;
  id: string;
  /** Move the block, or stretch its right edge */
  mode: 'move' | 'stretch';
  /** How far it was dragged, in sixteenth notes. Not rounded */
  by: number;
}

type Blocks = Pick<Song, 'melody' | 'chords'>;

/** The nearest eighth note, or an edge in the other lane when that is close */
function snap(time: number, edges: readonly number[]): number {
  const edge = edges.find((e) => Math.abs(e - time) <= TIMELINE_DRAG.EDGE_PULL);
  return edge ?? Math.round(time / TIMELINE_DRAG.GRID) * TIMELINE_DRAG.GRID;
}

/** The song with the drag applied, or null when nothing changes */
export function applyDrag({ melody, chords }: Blocks, { lane, id, mode, by }: BlockDrag): Blocks | null {
  const notes = getTimedMelody(melody);

  if (lane === 'melody') {
    const index = notes.findIndex(({ note }) => note.id === id);
    if (index < 0) return null;
    const { note, start } = notes[index];
    if (mode === 'move') {
      const moved = moveNote(melody, index, start + by);
      return moved.selected === index ? null : { melody: moved.melody, chords };
    }
    const edges = chords.flatMap((c) => [c.start, c.start + c.length]);
    const length = Math.max(1, snap(start + note.length + by, edges) - start);
    return by === 0 || length === note.length ? null : { melody: setLength(melody, index, length).melody, chords };
  }

  const chord = chords.find((c) => c.id === id);
  if (!chord) return null;
  const isPinned = melody.some((note) => note.midi !== null);
  const edges = notes.flatMap(({ note, start }) => [start, start + note.length]);
  if (mode === 'move') {
    const start = Math.max(0, snap(chord.start + by, edges));
    if (by === 0 || start === chord.start) return null;
    const moved = moveChord(chords, id, start, isPinned).chords;
    return moved.find((c) => c.id === id)?.start === chord.start ? null : { melody, chords: moved };
  }
  const length = Math.max(1, snap(chord.start + chord.length + by, edges) - chord.start);
  return by === 0 || length === chord.length ? null : { melody, chords: setChordLength(chords, id, length, isPinned).chords };
}
