/**
 * Where to play a melody: the way through all its notes that moves the hand the least
 *
 * Notes the player put somewhere stay there, and the rest are arranged around them.
 */

import type { MelodyNote, NeckPosition } from '../types/song';
import { getNoteSpots, isNoteTied } from './song-timeline';

/** What counts as effort. Only their relation matters */
const COST = {
  /** Per fret up the neck, so a melody doesn't start higher than it needs to */
  HEIGHT: 0.08,
  OPEN_STRING: 0.4,
  /** To or from an open string, which leaves the hand free to move */
  AROUND_OPEN: 1,
  /** Per fret between two notes */
  FRET: 0.2,
  /** Per fret beyond the next one, where the hand starts to move */
  SHIFT: 1.2,
  STRING: 0.5,
  /** Holding a note can't change where it is played */
  TIED_ELSEWHERE: 99,
} as const;

interface Step extends NeckPosition {
  cost: number;
  before: Step | null;
}

function getMoveCost(from: NeckPosition, to: NeckPosition): number {
  const strings = Math.abs(from.stringIndex - to.stringIndex) * COST.STRING;
  if (from.fret === 0 || to.fret === 0) return strings + COST.AROUND_OPEN;
  const frets = Math.abs(from.fret - to.fret);
  return strings + frets * COST.FRET + Math.max(0, frets - 1) * COST.SHIFT;
}

const isSame = (a: NeckPosition, b: NeckPosition) => a.stringIndex === b.stringIndex && a.fret === b.fret;

/** A place for every note, by id. Rests, and notes the neck can't play, are left out */
export function getMelodyPositions(
  melody: readonly MelodyNote[], tuning: readonly string[], maxFret: number
): Map<string, NeckPosition> {
  const ids: string[] = [];
  let last: Step[] = [];

  melody.forEach((note, i) => {
    if (note.midi === null) return;
    const spots = getNoteSpots(note.midi, tuning, maxFret);
    // The tuning may have changed since the player chose
    const chosen = spots.find((spot) => note.position && isSame(spot, note.position));
    const steps = (chosen ? [chosen] : spots).map<Step>((spot) => {
      const own = spot.fret * COST.HEIGHT + (spot.fret === 0 ? COST.OPEN_STRING : 0);
      let best: Step | null = null;
      let cost = Infinity;
      for (const step of last) {
        const tie = isNoteTied(melody, i) && !isSame(step, spot) ? COST.TIED_ELSEWHERE : 0;
        const total = step.cost + getMoveCost(step, spot) + tie;
        if (total < cost) {
          best = step;
          cost = total;
        }
      }
      return { ...spot, cost: own + (best ? cost : 0), before: best };
    });
    if (!steps.length) return;
    ids.push(note.id);
    last = steps;
  });

  const positions = new Map<string, NeckPosition>();
  let step: Step | null = last.length ? last.reduce((best, s) => (s.cost < best.cost ? s : best)) : null;
  for (let i = ids.length - 1; step; i -= 1) {
    positions.set(ids[i], { stringIndex: step.stringIndex, fret: step.fret });
    step = step.before;
  }
  return positions;
}
