/**
 * Where the fretting hand is during a melody: stretches it can play without moving
 */

import type { NeckPosition } from '../types/song';
import type { TimedNote } from './song-timeline';

export interface HandPosition {
  /** Lowest and highest fret, open strings aside */
  low: number;
  high: number;
  start: number;
  end: number;
}

/** Frets one hand covers with a small stretch, first to last */
const REACH = 4;

export function getHandPositions(notes: readonly TimedNote[], positions: ReadonlyMap<string, NeckPosition>): HandPosition[] {
  const hands: HandPosition[] = [];
  for (const { note, start } of notes) {
    const fret = positions.get(note.id)?.fret;
    if (!fret) continue;
    const end = start + note.length;
    const hand = hands.at(-1);
    if (hand && Math.max(hand.high, fret) - Math.min(hand.low, fret) <= REACH) {
      hand.low = Math.min(hand.low, fret);
      hand.high = Math.max(hand.high, fret);
      hand.end = end;
    } else {
      // Rests and open strings in between belong to the hand that is already there
      if (hand) hand.end = start;
      hands.push({ low: fret, high: fret, start: hand ? start : 0, end });
    }
  }
  return hands;
}
