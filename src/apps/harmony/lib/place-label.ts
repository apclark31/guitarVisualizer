import type { TimeSignature } from '../types/song';
import { getBarLength, getBeatLength } from './song-timeline';

/** "Bar 2, beat 3" */
export function getPlaceLabel(time: number, timeSignature: TimeSignature): string {
  const barLength = getBarLength(timeSignature);
  const bar = Math.floor(time / barLength) + 1;
  const beat = Math.floor((time % barLength) / getBeatLength(timeSignature)) + 1;
  return `Bar ${bar}, beat ${beat}`;
}
