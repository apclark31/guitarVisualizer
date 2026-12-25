/**
 * Rhythm under a tablature staff: stems, beams and dots, as in printed guitar tab
 */

import type { TimeSignature } from '../types/song';
import { getBeatLength, getDefaultChordLength } from './song-timeline';
import type { TimedNote } from './song-timeline';
import { isDotted, NOTE_LENGTHS } from './melody-edit';

export interface TabRhythm {
  id: string;
  start: number;
  isRest: boolean;
  /** Note value without its dot, in sixteenth notes. A length in between gets the one below */
  value: number;
  isDotted: boolean;
  /** For each beam, the outer one first: where it ends, or null for a short flag */
  beams: (number | null)[];
}

const DOT = 1.5;
const getValue = (length: number) =>
  isDotted(length) ? length / DOT : NOTE_LENGTHS.filter((value) => value <= length).at(-1) ?? 1;
const getBeamCount = (value: number) => (value === 1 ? 2 : value === 2 ? 1 : 0);

export function getTabRhythm(notes: readonly TimedNote[], timeSignature: TimeSignature): TabRhythm[] {
  // Notes join within a beat as it is counted. In 3/8 that is the whole bar
  const beat = Math.max(getDefaultChordLength(timeSignature), getBeatLength(timeSignature));
  const joins = (a: TimedNote | undefined, b: TimedNote | undefined, level: number) => Boolean(
    a && b && a.note.midi !== null && b.note.midi !== null &&
    Math.floor(a.start / beat) === Math.floor(b.start / beat) &&
    getBeamCount(getValue(a.note.length)) > level && getBeamCount(getValue(b.note.length)) > level
  );

  return notes.map((timed, i) => {
    const { note, start } = timed;
    const value = getValue(note.length);
    const isRest = note.midi === null;
    const levels = isRest ? [] : Array.from({ length: getBeamCount(value) }, (_, level) => level);
    return {
      id: note.id, start, isRest, value, isDotted: isDotted(note.length),
      beams: levels.flatMap((level) => {
        if (joins(timed, notes[i + 1], level)) return [notes[i + 1].start];
        // The note before already drew it
        return joins(notes[i - 1], timed, level) ? [] : [null];
      }),
    };
  });
}
