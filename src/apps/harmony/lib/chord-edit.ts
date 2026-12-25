/**
 * Chord edits for a song
 *
 * Pure functions, like melody-edit. Chords have a start, so gaps between them are rests.
 *
 * Under a melody, chords keep their place: a longer chord takes room from the next one and
 * a shorter one leaves a gap. Without a melody, later chords move along.
 */

import type { ChordBlock, Song } from '../types/song';
import { getDefaultChordLength, isChordTied } from './song-timeline';
import { createId } from './melody-edit';

/** What a chord is, apart from where it sits */
export type ChordContent = Pick<ChordBlock, 'root' | 'quality' | 'voicingIndex'>;

export interface ChordEdit {
  chords: ChordBlock[];
  /** Chord to select afterwards, or null when nothing is left there */
  selectedId: string | null;
}

const endOf = (chord: ChordBlock) => chord.start + chord.length;
const isSameChord = (a?: ChordBlock, b?: ChordBlock) =>
  Boolean(a && b && a.root === b.root && a.quality === b.quality && a.voicingIndex === b.voicingIndex);

function clean(chords: ChordBlock[]): ChordBlock[] {
  const sorted = [...chords].sort((a, b) => a.start - b.start);
  return sorted.map((chord, i) => (chord.isTied && !isChordTied(sorted, i) ? { ...chord, isTied: false } : chord));
}

/** Put a chord down, trimming or removing whatever it lands on */
function overwrite(chords: readonly ChordBlock[], placed: ChordBlock): ChordBlock[] {
  const rest = chords.filter((c) => c.id !== placed.id).flatMap((chord) => {
    if (endOf(chord) <= placed.start || chord.start >= endOf(placed)) return [chord];
    if (chord.start < placed.start) return [{ ...chord, length: placed.start - chord.start }];
    if (endOf(chord) <= endOf(placed)) return [];
    return [{ ...chord, start: endOf(placed), length: endOf(chord) - endOf(placed) }];
  });
  return clean([...rest, placed]);
}

const shiftFrom = (chords: readonly ChordBlock[], from: number, by: number) =>
  chords.map((chord) => (chord.start >= from ? { ...chord, start: chord.start + by } : chord));

export function getChordsEnd(chords: readonly ChordBlock[]): number {
  return Math.max(0, ...chords.map(endOf));
}

/** Where a chord goes when an empty place is tapped: on that beat, or right after the chord before */
export function getFreePlace({ chords, timeSignature }: Pick<Song, 'chords' | 'timeSignature'>, time: number): number {
  const beat = getDefaultChordLength(timeSignature);
  const before = chords.filter((c) => c.start <= time).at(-1);
  return Math.max(before ? endOf(before) : 0, Math.floor(time / beat) * beat);
}

/** Put a new chord at this time. Without a melody, later chords make room for it */
export function insertChord(
  chords: readonly ChordBlock[],
  { start, length, isTied, ...content }: ChordContent & Pick<ChordBlock, 'start' | 'length' | 'isTied'>,
  isPinned: boolean,
  id = createId('chord')
): ChordEdit {
  const placed: ChordBlock = { id, start, length, ...content, ...(isTied ? { isTied } : {}) };
  const next = Math.min(Infinity, ...chords.filter((c) => c.start >= start).map((c) => c.start));
  const missing = start + length - next;
  const moved = !isPinned && missing > 0 ? shiftFrom(chords, start, missing) : chords;
  return { chords: overwrite(moved, placed), selectedId: id };
}

export function setChordLength(chords: readonly ChordBlock[], id: string, length: number, isPinned: boolean): ChordEdit {
  const chord = chords.find((c) => c.id === id);
  if (!chord) return { chords: [...chords], selectedId: null };
  const resized = { ...chord, length };
  if (isPinned) return { chords: overwrite(chords, resized), selectedId: id };
  const moved = shiftFrom(chords, endOf(chord), length - chord.length);
  return { chords: clean(moved.map((c) => (c.id === id ? resized : c))), selectedId: id };
}

/** Take a chord out and leave its space empty. Deleting is the same thing */
export function restChord(chords: readonly ChordBlock[], id: string): ChordEdit {
  return { chords: clean(chords.filter((c) => c.id !== id)), selectedId: null };
}

/** Take out empty space at this time, up to the next chord. Later chords move back */
export function closeGap(chords: readonly ChordBlock[], start: number, length: number): ChordBlock[] {
  const next = Math.min(Infinity, ...chords.filter((c) => endOf(c) > start).map((c) => c.start));
  const free = Math.min(length, next - start);
  return next === Infinity || free <= 0 ? [...chords] : clean(shiftFrom(chords, next, -free));
}

/**
 * Move a chord to another time. Under a melody it replaces what it lands on and leaves a gap
 * behind. Without one the rest close up, and make room where it lands: before or after a chord,
 * whichever half it is dropped on.
 */
export function moveChord(chords: readonly ChordBlock[], id: string, start: number, isPinned: boolean): ChordEdit {
  const chord = chords.find((c) => c.id === id);
  if (!chord) return { chords: [...chords], selectedId: null };
  if (isPinned) return { chords: overwrite(chords, { ...chord, start }), selectedId: id };

  const others = shiftFrom(chords.filter((c) => c.id !== id), endOf(chord), -chord.length);
  const under = others.find((c) => c.start <= start && start < endOf(c));
  const isFirstHalf = under !== undefined && start < under.start + under.length / 2;
  const place = !under ? start : isFirstHalf ? under.start : endOf(under);
  const { root, quality, voicingIndex, length, isTied } = chord;
  return insertChord(others, { root, quality, voicingIndex, length, isTied, start: place }, false, id);
}

/** The chord and everything tied to it, in order */
function getTiedChords(chords: readonly ChordBlock[], id: string): ChordBlock[] {
  const index = chords.findIndex((c) => c.id === id);
  if (index < 0) return [];
  let first = index;
  let last = index;
  while (isChordTied(chords, first)) first -= 1;
  while (isChordTied(chords, last + 1)) last += 1;
  return chords.slice(first, last + 1);
}

/** Give a chord, and everything tied to it, another chord or voicing */
export function changeChord(chords: readonly ChordBlock[], id: string, content: ChordContent): ChordEdit {
  const ids = new Set(getTiedChords(chords, id).map((c) => c.id));
  return { chords: clean(chords.map((c) => (ids.has(c.id) ? { ...c, ...content } : c))), selectedId: id };
}

export function repeatChord(chords: readonly ChordBlock[], id: string, isPinned: boolean, isTied = false): ChordEdit {
  const last = getTiedChords(chords, id).at(-1);
  const chord = chords.find((c) => c.id === id);
  if (!last || !chord) return { chords: [...chords], selectedId: null };
  const { root, quality, voicingIndex, length } = chord;
  return insertChord(chords, { root, quality, voicingIndex, length, start: endOf(last), isTied }, isPinned);
}

/** The chord a tie button acts on: this one, or the next when only that side matches */
export function getTieChord(chords: readonly ChordBlock[], id: string): ChordBlock | null {
  const index = chords.findIndex((c) => c.id === id);
  const chord = chords[index];
  const before = chords[index - 1];
  const after = chords[index + 1];
  if (!chord) return null;
  if (isSameChord(before, chord) && endOf(before) === chord.start) return chord;
  return isSameChord(chord, after) && endOf(chord) === after.start ? after : null;
}

/** Tie to a matching neighbor, or undo that. Without one, add a tied copy */
export function toggleChordTie(chords: readonly ChordBlock[], id: string, isPinned: boolean): ChordEdit {
  const target = getTieChord(chords, id);
  if (!target) return repeatChord(chords, id, isPinned, true);
  return {
    chords: chords.map((c) => (c.id === target.id ? { ...c, isTied: !c.isTied } : c)),
    selectedId: id,
  };
}
