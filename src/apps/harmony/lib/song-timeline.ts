/**
 * Song timeline - timing logic for Harmony's songs
 *
 * Pure functions. Time is counted in sixteenth notes throughout.
 */

import { Note } from '@tonaljs/tonal';
import type { GuitarStringState, StringIndex } from '../../../shared/types';
import type { ChordBlock, MelodyNote, NeckPosition, Song, TimeSignature } from '../types/song';

const SIXTEENTHS_PER_WHOLE = 16;
const SIXTEENTHS_PER_QUARTER = 4;

export interface TimedNote {
  note: MelodyNote;
  start: number;
}

/** One attack, held for the full length of everything tied to it */
export type SongEvent =
  | { type: 'note'; start: number; length: number; midi: number }
  | { type: 'chord'; start: number; length: number; chord: ChordBlock };

export function getBarLength(timeSignature: TimeSignature): number {
  const [beats, unit] = timeSignature.split('/').map(Number);
  return (beats * SIXTEENTHS_PER_WHOLE) / unit;
}

/** Spacing of the grid lines inside a bar */
export function getBeatLength(timeSignature: TimeSignature): number {
  return SIXTEENTHS_PER_WHOLE / Number(timeSignature.split('/')[1]);
}

/** One beat as it is counted: a quarter note, or a dotted quarter in 6/8 and the like */
export function getDefaultChordLength(timeSignature: TimeSignature): number {
  const beat = getBeatLength(timeSignature);
  return timeSignature.endsWith('/8') ? beat * 3 : beat;
}

export function getSecondsPerSixteenth(tempo: number): number {
  return 60 / tempo / SIXTEENTHS_PER_QUARTER;
}

export function getTimedMelody(melody: readonly MelodyNote[]): TimedNote[] {
  let start = 0;
  return melody.map((note) => {
    const timed = { note, start };
    start += note.length;
    return timed;
  });
}

/** Length of the song, rounded up to whole bars. Never less than one bar */
export function getSongLength(song: Pick<Song, 'melody' | 'chords' | 'timeSignature'>): number {
  const melodyEnd = song.melody.reduce((sum, note) => sum + note.length, 0);
  const chordEnd = Math.max(0, ...song.chords.map((c) => c.start + c.length));
  const barLength = getBarLength(song.timeSignature);
  return Math.max(1, Math.ceil(Math.max(melodyEnd, chordEnd) / barLength)) * barLength;
}

export function isNoteTied(melody: readonly MelodyNote[], index: number): boolean {
  const note = melody[index];
  return Boolean(note?.isTied && note.midi !== null && melody[index - 1]?.midi === note.midi);
}

export function isChordTied(chords: readonly ChordBlock[], index: number): boolean {
  const chord = chords[index];
  const previous = chords[index - 1];
  return Boolean(
    chord?.isTied &&
      previous &&
      previous.start + previous.length === chord.start &&
      previous.root === chord.root &&
      previous.quality === chord.quality &&
      previous.voicingIndex === chord.voicingIndex
  );
}

/** Everything that sounds, in order. Tied notes and chords become one longer event */
export function getSongEvents(song: Pick<Song, 'melody' | 'chords'>): SongEvent[] {
  const notes: Extract<SongEvent, { type: 'note' }>[] = [];
  getTimedMelody(song.melody).forEach(({ note, start }, index) => {
    if (note.midi === null) return;
    if (isNoteTied(song.melody, index)) notes[notes.length - 1].length += note.length;
    else notes.push({ type: 'note', start, length: note.length, midi: note.midi });
  });

  const chords: Extract<SongEvent, { type: 'chord' }>[] = [];
  song.chords.forEach((chord, index) => {
    if (isChordTied(song.chords, index)) chords[chords.length - 1].length += chord.length;
    else chords.push({ type: 'chord', start: chord.start, length: chord.length, chord });
  });

  return [...notes, ...chords].sort((a, b) => a.start - b.start);
}

export function getNoteAt(melody: readonly MelodyNote[], time: number): MelodyNote | null {
  return getTimedMelody(melody).find(({ note, start }) => start <= time && time < start + note.length)?.note ?? null;
}

export function getChordAt(chords: readonly ChordBlock[], time: number): ChordBlock | null {
  return chords.find((c) => c.start <= time && time < c.start + c.length) ?? null;
}

/** Every place a pitch can be played, from the nut up */
export function getNoteSpots(midi: number, tuning: readonly string[], maxFret: number): NeckPosition[] {
  return tuning
    .map((open, i) => ({ stringIndex: i as StringIndex, fret: midi - (Note.midi(open) ?? Infinity) }))
    .filter(({ fret }) => fret >= 0 && fret <= maxFret)
    .sort((a, b) => a.fret - b.fret);
}

/**
 * Where to show a melody note on the neck: where it was put, or inside the chord shape when it is
 * already there, otherwise the closest spot to it (or to the nut without one).
 */
export function getNotePosition(
  midi: number,
  tuning: readonly string[],
  chord: GuitarStringState,
  maxFret: number,
  chosen?: NeckPosition
): NeckPosition | null {
  const spots = getNoteSpots(midi, tuning, maxFret);
  if (spots.length === 0) return null;

  const kept = spots.find((s) => s.stringIndex === chosen?.stringIndex && s.fret === chosen.fret);
  if (kept) return kept;

  const inChord = spots.find(({ stringIndex, fret }) => chord[stringIndex] === fret);
  if (inChord) return inChord;

  const fretted = Object.values(chord).filter((f): f is number => f !== null && f > 0);
  const center = fretted.length ? fretted.reduce((a, b) => a + b, 0) / fretted.length : 0;
  return spots.reduce((best, spot) =>
    Math.abs(spot.fret - center) < Math.abs(best.fret - center) ? spot : best
  );
}
