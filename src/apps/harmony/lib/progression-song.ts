/**
 * Progressions as songs
 *
 * A progression is a song without a melody. Its chords sit back to back on the same
 * timeline as the Explorer's, so both play and can be edited the same way.
 */

import type { ChordBlock, PlayableSong, TimeSignature } from '../types/song';
import { getBarLength } from './song-timeline';

const PROGRESSION_TIME_SIGNATURE: TimeSignature = '4/4';

/** Shared links and presets carry no lengths. They have always played one bar per chord */
export const PROGRESSION_CHORD_LENGTH = getBarLength(PROGRESSION_TIME_SIGNATURE);

/** Put chords back to back from the start, keeping their order and lengths */
export function placeInOrder<T extends Pick<ChordBlock, 'start' | 'length'>>(chords: readonly T[]): T[] {
  let start = 0;
  return chords.map((chord) => {
    const placed = { ...chord, start };
    start += chord.length;
    return placed;
  });
}

/** What playback needs. No key, as custom chords can be played before one is chosen */
export function getPlayableProgression(chords: readonly ChordBlock[], tempo: number): PlayableSong {
  return { timeSignature: PROGRESSION_TIME_SIGNATURE, tempo, melody: [], chords: [...chords] };
}
