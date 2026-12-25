/**
 * Chords to choose from for one place in a song: those that contain the melody note there, and
 * those of the key. Each comes with the voicing that suits the place best.
 */

import { Note } from '@tonaljs/tonal';
import type { FretNumber } from '../../chords/types';
import type { KeyContext } from '../../../shared/types';
import type { ChordBlock, MelodyNote } from '../types/song';
import { getKeyChromas } from './melody-edit';
import { getNoteName } from './note-names';
import { getTimedMelody } from './song-timeline';

export interface ChordOption {
  root: string;
  quality: string;
  voicingIndex: number;
  frets: readonly FretNumber[];
}

/** A melody note heard during a chord, and for how long */
export interface HeardNote {
  midi: number;
  length: number;
}

type GetVoicings = (chord: Pick<ChordBlock, 'root' | 'quality'>, tuning: readonly string[]) => readonly { frets: readonly FretNumber[] }[];

interface SuggestOptions {
  key: KeyContext;
  tuning: readonly string[];
  getVoicings: GetVoicings;
  /** What the melody does meanwhile */
  heard: readonly HeardNote[];
  /** Frets of the chord before, to stay close to */
  before: readonly FretNumber[] | null;
}

/** Semitones above the root */
const QUALITY_BY_SEMITONES: Record<string, string> = {
  '4,7': 'Major', '3,7': 'Minor', '3,6': 'Diminished',
  '4,7,11': 'Major 7', '3,7,10': 'Minor 7', '4,7,10': 'Dominant 7', '3,6,10': 'Minor 7♭5',
};
/** Tried on every root when no chord of the key has the melody note, like a blue note */
const COMMON_QUALITIES = ['Major', 'Minor', 'Dominant 7'] as const;

/** How much each thing counts. Lower totals come first */
const SCORE = {
  /** Melody notes that aren't in the chord, as a share of the time */
  OUTSIDE: 12,
  MELODY_ON_TOP: -6,
  MELODY_IN_SHAPE: -2,
  /** Per fret away from the chord before, or from the nut without one */
  FRET_FROM_BEFORE: 0.7,
  FRET_FROM_NUT: 0.6,
  /** Sevenths and diminished chords come after plain ones that do as well */
  COLOR: 1.5,
} as const;

const mod12 = (n: number) => ((n % 12) + 12) % 12;

/** Melody notes heard between two times, first one first */
export function getHeardNotes(melody: readonly MelodyNote[], start: number, length: number): HeardNote[] {
  return getTimedMelody(melody).flatMap(({ note, start: at }) => {
    const overlap = Math.min(start + length, at + note.length) - Math.max(start, at);
    return note.midi === null || overlap <= 0 ? [] : [{ midi: note.midi, length: overlap }];
  });
}

/** Triad and seventh on every degree. Minor keys also get their major V */
function getKeyChordChoices(key: KeyContext): { root: string; quality: string }[] {
  const chromas = getKeyChromas(key);
  return chromas.flatMap((rootChroma, degree) => {
    const root = getNoteName(rootChroma, key);
    const [third, fifth, seventh] = [2, 4, 6].map((step) => mod12(chromas[(degree + step) % 7] - rootChroma));
    const qualities = [QUALITY_BY_SEMITONES[`${third},${fifth}`], QUALITY_BY_SEMITONES[`${third},${fifth},${seventh}`]];
    if (key.type === 'minor' && degree === 4) qualities.push('Major', 'Dominant 7');
    return qualities.filter(Boolean).map((quality) => ({ root, quality }));
  });
}

const getMidis = (frets: readonly FretNumber[], tuning: readonly string[]) =>
  frets.flatMap((fret, i) => (fret === null ? [] : (Note.midi(tuning[i]) ?? 0) + fret));

function getCenter(frets: readonly FretNumber[]): number {
  const fretted = frets.filter((f): f is number => f !== null && f > 0);
  return fretted.length ? fretted.reduce((a, b) => a + b, 0) / fretted.length : 0;
}

/** The notes of a shape as pitch classes, from the root up */
export function getChordTones(root: string, frets: readonly FretNumber[], tuning: readonly string[]): number[] {
  const rootChroma = Note.chroma(root) ?? 0;
  return [...new Set(getMidis(frets, tuning).map(mod12))].sort((a, b) => mod12(a - rootChroma) - mod12(b - rootChroma));
}

/** The best voicing of one chord for this place, or null when it can't be played */
function pickVoicing(
  { root, quality }: { root: string; quality: string }, { tuning, getVoicings, heard, before }: SuggestOptions
): (ChordOption & { score: number }) | null {
  const total = heard.reduce((sum, note) => sum + note.length, 0);
  const options = getVoicings({ root, quality }, tuning).map(({ frets }, voicingIndex) => {
    const midis = getMidis(frets, tuning);
    const chromas = midis.map(mod12);
    const inChord = heard.reduce((sum, { midi, length }) => sum + (chromas.includes(mod12(midi)) ? length : 0), 0);
    const first = heard[0]?.midi;
    let score = total ? (1 - inChord / total) * SCORE.OUTSIDE : 0;
    if (first !== undefined && Math.max(...midis) === first) score += SCORE.MELODY_ON_TOP;
    else if (first !== undefined && midis.includes(first)) score += SCORE.MELODY_IN_SHAPE;
    score += before
      ? Math.abs(getCenter(frets) - getCenter(before)) * SCORE.FRET_FROM_BEFORE
      : getCenter(frets) * SCORE.FRET_FROM_NUT;
    if (quality !== 'Major' && quality !== 'Minor') score += SCORE.COLOR;
    return { root, quality, voicingIndex, frets, score };
  });
  return options.length ? options.reduce((best, option) => (option.score < best.score ? option : best)) : null;
}

/** Every chord of the key, by degree */
export function getChordsInKey(options: SuggestOptions): ChordOption[] {
  return getKeyChordChoices(options.key).flatMap((chord) => pickVoicing(chord, options) ?? []);
}

/** Chords that contain the first melody note heard, best first */
export function getChordsWithMelody(options: SuggestOptions): ChordOption[] {
  const { key, tuning, heard } = options;
  if (!heard.length) return [];
  const chroma = mod12(heard[0].midi);
  const suggest = (chords: readonly { root: string; quality: string }[]) => chords
    .flatMap((chord) => pickVoicing(chord, options) ?? [])
    .filter(({ root, frets }) => getChordTones(root, frets, tuning).includes(chroma))
    .sort((a, b) => a.score - b.score);

  const inKey = suggest(getKeyChordChoices(key));
  if (inKey.length) return inKey;
  return suggest(Array.from({ length: 12 }, (_, i) => getNoteName(i, key))
    .flatMap((root) => COMMON_QUALITIES.map((quality) => ({ root, quality }))));
}
