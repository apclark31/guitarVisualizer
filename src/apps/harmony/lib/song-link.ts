/**
 * Songs in share links
 *
 * /harmony/?k=Cmaj&p=1,5,6,4&bpm=90 is the original form: scale degrees, one bar each. It stays
 * in use for progressions it can describe. Anything else adds:
 *   ts  time signature, when it isn't 4/4
 *   c   chords, "start.length.root.quality.voicing" joined by "_", with ".t" when tied
 *   m   melody, "midi.length.string.fret" joined by "_", "r.length" for a rest, with ".t" when tied
 */

import { FRET_COUNT } from '../../../shared/config/constants';
import { decodeNoteFromUrl, encodeNoteForUrl } from '../../../shared/lib/url-notes';
import type { KeyContext, StringIndex } from '../../../shared/types';
import { CHORD_QUALITIES, decodeKeyFromUrl, encodeKeyForUrl, getDiatonicChords } from '../../chords/config/constants';
import { DEFAULT_TEMPO, MAX_TEMPO, MIN_TEMPO } from '../config/constants';
import type { ChordBlock, MelodyNote, Song, TimeSignature } from '../types/song';
import { createId } from './melody-edit';
import { getBarLength } from './song-timeline';

const TIME_SIGNATURES: readonly TimeSignature[] = ['2/4', '3/4', '4/4', '3/8', '6/8', '9/8', '12/8'];
const DEFAULT_TIME_SIGNATURE: TimeSignature = '4/4';
const MAX_LENGTH = 96;
const MAX_ITEMS = 1000;
const MAX_START = MAX_ITEMS * MAX_LENGTH;
const MIDI_RANGE = [12, 120] as const;
const STRING_COUNT = 6;
const MAX_VOICING = 99;
const ROOT_PATTERN = /^[A-G][#b]?$/;

/** Links have always played one bar per chord */
export const LINK_CHORD_LENGTH = getBarLength(DEFAULT_TIME_SIGNATURE);

const FAMILY_TO_QUALITY: Record<string, string> = { Major: 'Major', Minor: 'Minor', Diminished: 'Diminished' };

/** The plain chord on each degree of the key */
export function getKeyChords(key: KeyContext) {
  return getDiatonicChords(key.root, key.type).map(({ root, family, numeral, degree }) => ({
    root, numeral, degree, quality: FAMILY_TO_QUALITY[family] ?? 'Major',
  }));
}

/** Chords on these scale degrees, back to back */
export function getChordsFromDegrees(degrees: readonly number[], key: KeyContext, length: number): ChordBlock[] {
  const keyChords = getKeyChords(key);
  return degrees
    .flatMap((degree) => keyChords.find((c) => c.degree === degree) ?? [])
    .map(({ root, quality }, i) => ({ id: createId('chord'), start: i * length, length, root, quality, voicingIndex: 0 }));
}

const getDegree = (chord: ChordBlock, key: KeyContext) =>
  getKeyChords(key).find((c) => c.root === chord.root && c.quality === chord.quality)?.degree ?? 0;

function isPlainProgression({ melody, chords, key, timeSignature }: Song): boolean {
  return melody.length === 0 && timeSignature === DEFAULT_TIME_SIGNATURE && chords.every((chord, i) =>
    chord.start === i * LINK_CHORD_LENGTH && chord.length === LINK_CHORD_LENGTH &&
    chord.voicingIndex === 0 && !chord.isTied && getDegree(chord, key) > 0
  );
}

export function encodeSong(song: Song): URLSearchParams {
  const { key, tempo, timeSignature, chords, melody } = song;
  const params = new URLSearchParams({ k: encodeKeyForUrl(key.root, key.type) });
  if (chords.length) params.set('p', chords.map((c) => getDegree(c, key)).join(','));
  if (tempo !== DEFAULT_TEMPO) params.set('bpm', String(tempo));
  if (isPlainProgression(song)) return params;

  if (timeSignature !== DEFAULT_TIME_SIGNATURE) params.set('ts', timeSignature);
  if (chords.length) {
    params.set('c', chords.map((c) =>
      [c.start, c.length, encodeNoteForUrl(c.root), c.quality, c.voicingIndex, ...(c.isTied ? ['t'] : [])].join('.')
    ).join('_'));
  }
  if (melody.length) {
    params.set('m', melody.map(({ midi, length, position, isTied }) =>
      [
        midi ?? 'r', length,
        ...(midi !== null && position ? [position.stringIndex, position.fret] : []),
        ...(isTied ? ['t'] : []),
      ].join('.')
    ).join('_'));
  }
  return params;
}

/** A whole number in range, or null */
function toNumber(value: string | undefined, min: number, max: number): number | null {
  if (value === undefined || !/^\d+$/.test(value)) return null;
  const number = Number(value);
  return number >= min && number <= max ? number : null;
}

function decodeChords(value: string): ChordBlock[] {
  let end = 0;
  return value.split('_').slice(0, MAX_ITEMS).flatMap((item) => {
    const [startText, lengthText, rootText, quality, voicingText, tie] = item.split('.');
    const start = toNumber(startText, end, MAX_START);
    const length = toNumber(lengthText, 1, MAX_LENGTH);
    const root = decodeNoteFromUrl(rootText ?? '');
    if (start === null || length === null || !ROOT_PATTERN.test(root) || !CHORD_QUALITIES.includes(quality)) return [];
    end = start + length;
    return [{
      id: createId('chord'), start, length, root, quality,
      voicingIndex: toNumber(voicingText, 0, MAX_VOICING) ?? 0, ...(tie === 't' ? { isTied: true } : {}),
    }];
  });
}

function decodeMelody(value: string): MelodyNote[] {
  return value.split('_').slice(0, MAX_ITEMS).flatMap((item): MelodyNote[] => {
    const parts = item.split('.');
    const isTied = parts.at(-1) === 't';
    const [pitch, lengthText, stringText, fretText] = isTied ? parts.slice(0, -1) : parts;
    const length = toNumber(lengthText, 1, MAX_LENGTH);
    const midi = pitch === 'r' ? null : toNumber(pitch, ...MIDI_RANGE);
    if (length === null || (midi === null && pitch !== 'r')) return [];
    const stringIndex = toNumber(stringText, 0, STRING_COUNT - 1);
    const fret = toNumber(fretText, 0, FRET_COUNT);
    return [{
      id: createId('note'), midi, length,
      ...(stringIndex !== null && fret !== null ? { position: { stringIndex: stringIndex as StringIndex, fret } } : {}),
      ...(isTied ? { isTied } : {}),
    }];
  });
}

/** The song in a link, or null without a key. Parts that can't be read are skipped */
export function decodeSong(params: URLSearchParams): Song | null {
  const key = decodeKeyFromUrl(params.get('k') ?? '');
  if (!key) return null;
  const tempo = Number(params.get('bpm') ?? DEFAULT_TEMPO);
  const timeSignature = TIME_SIGNATURES.find((t) => t === params.get('ts')) ?? DEFAULT_TIME_SIGNATURE;
  const chords = params.has('c')
    ? decodeChords(params.get('c') ?? '')
    : getChordsFromDegrees((params.get('p') ?? '').split(',').map(Number), key, LINK_CHORD_LENGTH);
  return {
    id: createId('song'),
    name: 'Shared song',
    key,
    timeSignature,
    tempo: Number.isFinite(tempo) && tempo > 0 ? Math.max(MIN_TEMPO, Math.min(MAX_TEMPO, Math.round(tempo))) : DEFAULT_TEMPO,
    melody: params.has('m') ? decodeMelody(params.get('m') ?? '') : [],
    chords,
  };
}
