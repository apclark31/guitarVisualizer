import { describe, expect, it } from 'vitest';
import { FRET_COUNT, STANDARD_TUNING } from '../../../shared/config/constants';
import type { NeckPosition } from '../types/song';
import { getHandPositions } from './hand-positions';
import { getKeyChromas } from './melody-edit';
import { getTimedMelody } from './song-timeline';
import { getClosestFret, getMidiAt, getOnString, stepFret, stepString } from './tab-edit';

const C = getKeyChromas({ root: 'C', type: 'major' });
const at = (stringIndex: number, fret: number) => ({ stringIndex, fret }) as NeckPosition;

describe('moving a note in tab', () => {
  it('keeps the note when it changes string', () => {
    const up = stepString(at(3, 9), 1, STANDARD_TUNING, FRET_COUNT)!;
    expect(up).toEqual(at(4, 5));
    expect(getMidiAt(up, STANDARD_TUNING)).toBe(getMidiAt(at(3, 9), STANDARD_TUNING));
    // E4 is the open high string, and above that there is nothing
    expect(stepString(up, 1, STANDARD_TUNING, FRET_COUNT)).toEqual(at(5, 0));
    expect(stepString(at(5, 0), 1, STANDARD_TUNING, FRET_COUNT)).toBeNull();
    expect(getOnString(64, 0, STANDARD_TUNING, FRET_COUNT)).toBeNull();
  });

  it('steps through the key, or through every fret', () => {
    expect(stepFret(at(4, 1), 1, STANDARD_TUNING, FRET_COUNT, C)).toEqual(at(4, 3));
    expect(stepFret(at(4, 1), 1, STANDARD_TUNING, FRET_COUNT, null)).toEqual(at(4, 2));
    // From outside the key it goes back in
    expect(stepFret(at(4, 2), -1, STANDARD_TUNING, FRET_COUNT, C)).toEqual(at(4, 1));
    expect(stepFret(at(4, FRET_COUNT), 1, STANDARD_TUNING, FRET_COUNT, null)).toBeNull();
  });

  it('follows the tuning', () => {
    const dropD = ['D2', ...STANDARD_TUNING.slice(1)];
    expect(getMidiAt(at(0, 2), dropD)).toBe(40);
    expect(getClosestFret(0, 3, dropD, FRET_COUNT, C)).toEqual(at(0, 3));
  });

  it('puts a new note near the hand', () => {
    expect(getClosestFret(4, 9, STANDARD_TUNING, FRET_COUNT, C)).toEqual(at(4, 8));
    expect(getClosestFret(4, 5, STANDARD_TUNING, FRET_COUNT, C)).toEqual(at(4, 5));
  });
});

describe('hand positions', () => {
  const hands = (...frets: number[]) => getHandPositions(
    getTimedMelody(frets.map((_, i) => ({ id: `n${i}`, midi: 60, length: 4 }))),
    new Map(frets.map((fret, i) => [`n${i}`, at(4, fret)]))
  ).map(({ low, high, start, end }) => [low, high, start, end]);

  it('start a new one where the hand has to move', () => {
    expect(hands(5, 8, 7, 12, 10)).toEqual([[5, 8, 0, 12], [10, 12, 12, 20]]);
  });

  it('do not move for open strings', () => {
    expect(hands(2, 0, 3)).toEqual([[2, 3, 0, 12]]);
    expect(hands(0, 0)).toEqual([]);
  });
});
