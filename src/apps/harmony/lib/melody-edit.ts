/**
 * Melody edits for the Explorer
 *
 * Pure functions: each takes the melody and the selected index, and returns the
 * new melody with what should be selected next. Changing a length shifts the
 * notes after it. Tied notes share one pitch, so pitch changes apply to them all.
 */

import { Note, Scale } from '@tonaljs/tonal';
import type { KeyContext } from '../../../shared/types';
import { getDiatonicChords } from '../../chords/config/constants';
import type { MelodyNote, NeckPosition, Song } from '../types/song';
import { isNoteTied } from './song-timeline';

export interface MelodyEdit {
  melody: MelodyNote[];
  /** Index to select afterwards, or -1 for the slot at the end */
  selected: number;
  /** Length for that slot. Otherwise it follows the last note */
  slotLength?: number;
}

/** Undotted lengths, in sixteenth notes */
export const NOTE_LENGTHS = [1, 2, 4, 8, 16] as const;
const DOT = 1.5;

let idCounter = 0;
/** Unique across reloads, so saved notes never clash with new ones */
export function createId(prefix: string): string {
  idCounter += 1;
  return `${prefix}-${Date.now().toString(36)}-${idCounter}`;
}

export function getBaseLength(length: number): number {
  return isDotted(length) ? length / DOT : length;
}

export function isDotted(length: number): boolean {
  return NOTE_LENGTHS.some((base) => base > 1 && base * DOT === length);
}

/** A sixteenth can't be dotted, as nothing shorter is on the grid */
export function toggleDot(length: number): number {
  if (isDotted(length)) return length / DOT;
  return length > 1 && NOTE_LENGTHS.some((base) => base === length) ? length * DOT : length;
}

/** Pitch classes in the key */
export function getKeyChromas({ root, type }: KeyContext): number[] {
  return Scale.get(`${root} ${type}`).notes.flatMap((note) => Note.chroma(note) ?? []);
}

/** First and last index of the notes tied together around this one */
export function getTiedRange(melody: readonly MelodyNote[], index: number): [number, number] {
  let start = index;
  let end = index;
  while (isNoteTied(melody, start)) start -= 1;
  while (isNoteTied(melody, end + 1)) end += 1;
  return [start, end];
}

/** Drop ties that no longer join two equal notes, so they don't come back later */
function clearBrokenTies(melody: MelodyNote[]): MelodyNote[] {
  return melody.map((note, i) => (note.isTied && !isNoteTied(melody, i) ? { ...note, isTied: false } : note));
}

function insertAfter(melody: readonly MelodyNote[], index: number, note: Omit<MelodyNote, 'id'>): MelodyEdit {
  const next = [...melody];
  next.splice(index + 1, 0, { ...note, id: createId('note') });
  return { melody: clearBrokenTies(next), selected: index + 1 };
}

/** Put a note, or a rest, in the empty slot at this index. Later notes move along */
export function insertNote(
  melody: readonly MelodyNote[], index: number, note: Pick<MelodyNote, 'midi' | 'length' | 'position'>
): MelodyEdit {
  return insertAfter(melody, index - 1, note);
}

/** Give the selected note, and everything tied to it, another pitch or place on the neck */
export function setPitch(
  melody: readonly MelodyNote[], selected: number, midi: number, position?: NeckPosition
): MelodyEdit {
  const [start, end] = getTiedRange(melody, selected);
  const next = melody.map((note, i) => (i >= start && i <= end ? { ...note, midi, position } : note));
  return { melody: clearBrokenTies(next), selected };
}

/** Write down where every note is played now, so that moving one leaves the others alone */
export function pinNotes(melody: readonly MelodyNote[], places: ReadonlyMap<string, NeckPosition>): MelodyNote[] {
  return melody.map((note) => (note.midi === null || !places.has(note.id) ? note : { ...note, position: places.get(note.id) }));
}

/** Move to the next note of the key, up or down. Null when there is none in range */
export function stepPitch(midi: number, direction: 1 | -1, chromas: readonly number[], isPlayable: (midi: number) => boolean): number | null {
  for (let next = midi + direction; Math.abs(next - midi) <= 12; next += direction) {
    if (chromas.includes(((next % 12) + 12) % 12)) return isPlayable(next) ? next : null;
  }
  return null;
}

export function setLength(melody: readonly MelodyNote[], selected: number, length: number): MelodyEdit {
  return { melody: melody.map((note, i) => (i === selected ? { ...note, length } : note)), selected };
}

/** Move a note so that it starts near this time. The others close up and make room */
export function moveNote(melody: readonly MelodyNote[], selected: number, start: number): MelodyEdit {
  const note = melody[selected];
  const others = melody.filter((_, i) => i !== selected);
  let index = 0;
  let time = 0;
  while (index < others.length && start >= time + others[index].length / 2) {
    time += others[index].length;
    index += 1;
  }
  return { melody: clearBrokenTies([...others.slice(0, index), note, ...others.slice(index)]), selected: index };
}

export function makeRest(melody: readonly MelodyNote[], selected: number): MelodyEdit {
  const next = melody.map((note, i) =>
    i === selected ? { id: note.id, midi: null, length: note.length } : note
  );
  return { melody: clearBrokenTies(next), selected };
}

/** Copy the note after itself, past anything tied to it */
export function repeatNote(melody: readonly MelodyNote[], selected: number, isTied = false): MelodyEdit {
  const { midi, length, position } = melody[selected];
  return insertAfter(melody, getTiedRange(melody, selected)[1], { midi, length, position, isTied });
}

/** The note a tie button acts on: this one, or the next when only that side matches */
export function getTieIndex(melody: readonly MelodyNote[], selected: number): number | null {
  const midi = melody[selected]?.midi ?? null;
  if (midi === null) return null;
  if (melody[selected - 1]?.midi === midi) return selected;
  return melody[selected + 1]?.midi === midi ? selected + 1 : null;
}

/** Tie to a matching neighbor, or undo that. Without one, add a tied copy */
export function toggleTie(melody: readonly MelodyNote[], selected: number): MelodyEdit {
  const index = getTieIndex(melody, selected);
  if (index === null) return repeatNote(melody, selected, true);
  // A tied pair is one sound, so it needs one place on the neck
  const { position } = melody[index - 1];
  return {
    melody: melody.map((note, i) =>
      i === index ? { ...note, isTied: !note.isTied, position: note.isTied ? note.position : position } : note
    ),
    selected,
  };
}

/**
 * Change the key. Between two major or two minor keys everything moves with it, by
 * the shortest way that stays on the neck. Between major and minor the notes stay
 * put, since a relative key has the same ones.
 */
export function changeKey(song: Song, key: KeyContext, isPlayable: (midi: number) => boolean): Song {
  const from = Note.chroma(song.key.root) ?? 0;
  const to = Note.chroma(key.root) ?? 0;
  const up = (to - from + 12) % 12;
  if (up === 0 || key.type !== song.key.type) return { ...song, key };

  const fits = (shift: number) => song.melody.every(({ midi }) => midi === null || isPlayable(midi + shift));
  const [near, far] = up > 6 ? [up - 12, up] : [up, up - 12];
  const shift = !fits(near) && fits(far) ? far : near;
  const names = getDiatonicChords(key.root, key.type).map((c) => c.root);
  const moveRoot = (root: string) => {
    const chroma = ((Note.chroma(root) ?? 0) + up) % 12;
    return names.find((n) => Note.chroma(n) === chroma) ?? Note.pitchClass(Note.fromMidiSharps(60 + chroma));
  };

  return {
    ...song,
    key,
    melody: song.melody.map((note) =>
      note.midi === null ? note : { ...note, midi: note.midi + shift, position: undefined }
    ),
    chords: song.chords.map((chord) => ({ ...chord, root: moveRoot(chord.root), voicingIndex: 0 })),
  };
}

/**
 * Deleting a note leaves its space as a rest. Deleting that rest takes out the space. At the end
 * there is nothing to hold in place, so the space becomes the slot for the next note.
 */
export function deleteNote(melody: readonly MelodyNote[], selected: number): MelodyEdit {
  const isLast = selected === melody.length - 1;
  if (!isLast && melody[selected].midi !== null) return makeRest(melody, selected);
  const next = melody.filter((_, i) => i !== selected);
  if (isLast) return { melody: next, selected: -1, slotLength: melody[selected].length };
  return { melody: clearBrokenTies(next), selected: next.length ? Math.max(0, selected - 1) : -1 };
}
