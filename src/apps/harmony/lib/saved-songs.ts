/**
 * Saved songs - melodies kept in this browser
 */

import type { ChordBlock, MelodyNote, Song } from '../types/song';
import { getBarLength } from './song-timeline';

const STORAGE_KEY = 'fret-atlas-songs';

export interface SavedSongs {
  songs: Song[];
  /** The song to open next time */
  lastOpenId: string | null;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;
const isLength = (value: unknown): value is number => typeof value === 'number' && value > 0 && Number.isFinite(value);

const isNote = (value: unknown): value is MelodyNote =>
  isRecord(value) && typeof value.id === 'string' && isLength(value.length) &&
  (value.midi === null || typeof value.midi === 'number');

const isChord = (value: unknown): value is ChordBlock =>
  isRecord(value) && typeof value.id === 'string' && isLength(value.length) && typeof value.start === 'number' &&
  typeof value.root === 'string' && typeof value.quality === 'string' && typeof value.voicingIndex === 'number';

function isSong(value: unknown): value is Song {
  return (
    isRecord(value) &&
    typeof value.id === 'string' &&
    typeof value.name === 'string' &&
    isRecord(value.key) && typeof value.key.root === 'string' &&
    (value.key.type === 'major' || value.key.type === 'minor') &&
    typeof value.timeSignature === 'string' && isLength(getBarLength(value.timeSignature as Song['timeSignature'])) &&
    isLength(value.tempo) &&
    Array.isArray(value.melody) && value.melody.every(isNote) &&
    Array.isArray(value.chords) && value.chords.every(isChord)
  );
}

/** Songs that can't be read are skipped, so one bad entry never hides the rest */
export function loadSavedSongs(): SavedSongs {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null');
    if (isRecord(stored) && Array.isArray(stored.songs)) {
      const songs = stored.songs.filter(isSong);
      return { songs, lastOpenId: songs.find((s) => s.id === stored.lastOpenId)?.id ?? null };
    }
  } catch {
    // localStorage not available, or not readable
  }
  return { songs: [], lastOpenId: null };
}

/** False when the browser refused, so the screen can say so */
export function storeSavedSongs(saved: SavedSongs): boolean {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(saved));
    return true;
  } catch {
    return false;
  }
}

/** "My melody", then "My melody 2" and so on */
export function getUniqueName(base: string, songs: readonly Song[]): string {
  const names = new Set(songs.map((s) => s.name));
  if (!names.has(base)) return base;
  let n = 2;
  while (names.has(`${base} ${n}`)) n += 1;
  return `${base} ${n}`;
}
