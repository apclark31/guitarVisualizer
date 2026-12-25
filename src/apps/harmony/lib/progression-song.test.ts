import { describe, expect, it } from 'vitest';
import type { ChordBlock } from '../types/song';
import { getPlayableProgression, placeInOrder, PROGRESSION_CHORD_LENGTH } from './progression-song';
import { getSecondsPerSixteenth, getSongEvents, getSongLength } from './song-timeline';

const chord = (id: string, length = PROGRESSION_CHORD_LENGTH): ChordBlock =>
  ({ id, start: 0, length, root: 'C', quality: 'Major', voicingIndex: 0 });

describe('placeInOrder', () => {
  it('puts chords back to back, whatever their lengths', () => {
    expect(placeInOrder([chord('a', 4), chord('b', 8), chord('c', 4)]).map((c) => c.start)).toEqual([0, 4, 12]);
  });
});

describe('getPlayableProgression', () => {
  it('plays one bar of four beats per chord, as shared links always have', () => {
    const song = getPlayableProgression(placeInOrder([chord('a'), chord('b'), chord('c')]), 100);
    const seconds = getSongEvents(song).map((e) => e.start * getSecondsPerSixteenth(song.tempo));
    expect(seconds).toEqual([0, 2.4, 4.8]);
    expect(getSongLength(song)).toBe(48);
  });
});
