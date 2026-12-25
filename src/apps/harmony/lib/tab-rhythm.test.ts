import { describe, expect, it } from 'vitest';
import type { TimeSignature } from '../types/song';
import { getTimedMelody } from './song-timeline';
import { getTabRhythm } from './tab-rhythm';

const rhythm = (lengths: number[], timeSignature: TimeSignature = '4/4', rests: number[] = []) => getTabRhythm(
  getTimedMelody(lengths.map((length, i) => ({ id: `n${i}`, midi: rests.includes(i) ? null : 64, length }))), timeSignature
);

describe('tab rhythm', () => {
  it('joins eighth notes within a beat, not across beats', () => {
    expect(rhythm([2, 2, 2, 2]).map((r) => r.beams)).toEqual([[2], [], [6], []]);
  });

  it('counts in dotted quarters in 12/8', () => {
    expect(rhythm([2, 2, 2, 2], '12/8').map((r) => r.beams)).toEqual([[2], [4], [], [null]]);
  });

  it('gives a sixteenth its own second beam next to an eighth', () => {
    expect(rhythm([2, 1, 1]).map((r) => r.beams)).toEqual([[2], [3, 3], []]);
    expect(rhythm([3, 1]).map((r) => [r.value, r.isDotted, r.beams])).toEqual([[2, true, [3]], [1, false, [null]]]);
  });

  it('does not beam rests or long notes', () => {
    expect(rhythm([2, 2, 4, 8], '4/4', [0]).map((r) => r.beams)).toEqual([[], [null], [], []]);
  });

  it('draws a length in between as the value below it', () => {
    expect(rhythm([5, 10]).map((r) => [r.value, r.isDotted])).toEqual([[4, false], [8, false]]);
  });
});
