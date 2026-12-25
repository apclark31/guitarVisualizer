/**
 * Moving a melody note around in tablature. Up and down changes the string and keeps the note,
 * left and right changes the fret and so the note.
 */

import { Note } from '@tonaljs/tonal';
import type { StringIndex } from '../../../shared/types';
import type { NeckPosition } from '../types/song';

const STRING_COUNT = 6;

export function getMidiAt({ stringIndex, fret }: NeckPosition, tuning: readonly string[]): number {
  return (Note.midi(tuning[stringIndex]) ?? 0) + fret;
}

/** The same note on this string, or null when it isn't there */
export function getOnString(midi: number, string: number, tuning: readonly string[], maxFret: number): NeckPosition | null {
  const open = Note.midi(tuning[string]);
  if (open === null || open === undefined) return null;
  const fret = midi - open;
  return fret >= 0 && fret <= maxFret ? { stringIndex: string as StringIndex, fret } : null;
}

/** The same note on the next string that has it, going up (1) or down (-1) */
export function stepString(from: NeckPosition, direction: 1 | -1, tuning: readonly string[], maxFret: number): NeckPosition | null {
  const midi = getMidiAt(from, tuning);
  for (let string = from.stringIndex + direction; string >= 0 && string < STRING_COUNT; string += direction) {
    const place = getOnString(midi, string, tuning, maxFret);
    if (place) return place;
  }
  return null;
}

/** The next fret on the same string. Pass the key's notes to skip the others */
export function stepFret(
  from: NeckPosition, direction: 1 | -1, tuning: readonly string[], maxFret: number, chromas: readonly number[] | null
): NeckPosition | null {
  for (let fret = from.fret + direction; fret >= 0 && fret <= maxFret; fret += direction) {
    const place = { ...from, fret };
    if (!chromas || chromas.includes(getMidiAt(place, tuning) % 12)) return place;
  }
  return null;
}

/** Where a new note goes on a string: the fret in the key closest to where the hand is */
export function getClosestFret(
  string: number, handFret: number, tuning: readonly string[], maxFret: number, chromas: readonly number[]
): NeckPosition {
  const frets = Array.from({ length: maxFret + 1 }, (_, fret) => fret)
    .filter((fret) => chromas.includes(getMidiAt({ stringIndex: string as StringIndex, fret }, tuning) % 12));
  const fret = frets.reduce((best, f) => (Math.abs(f - handFret) < Math.abs(best - handFret) ? f : best), frets[0] ?? 0);
  return { stringIndex: string as StringIndex, fret };
}
