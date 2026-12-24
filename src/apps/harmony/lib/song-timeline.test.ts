import { describe, expect, it } from 'vitest';
import { FRET_COUNT, STANDARD_TUNING } from '../../../shared/config/constants';
import type { GuitarStringState } from '../../../shared/types';
import type { ChordBlock, MelodyNote } from '../types/song';
import {
  getBarLength,
  getBeatLength,
  getChordAt,
  getNoteAt,
  getNotePosition,
  getSecondsPerSixteenth,
  getSongEvents,
  getSongLength,
  isChordTied,
} from './song-timeline';

const note = (id: string, midi: number | null, length: number, isTied = false): MelodyNote => ({ id, midi, length, isTied });
const chord = (id: string, start: number, length: number, root = 'C', isTied = false): ChordBlock => ({
  id, start, length, root, quality: 'Major', voicingIndex: 0, isTied,
});
const EMPTY: GuitarStringState = { 0: null, 1: null, 2: null, 3: null, 4: null, 5: null };

describe('time signatures', () => {
  it.each([['4/4', 16, 4], ['3/4', 12, 4], ['6/8', 12, 2], ['3/8', 6, 2]] as const)('%s', (signature, bar, beat) => {
    expect(getBarLength(signature)).toBe(bar);
    expect(getBeatLength(signature)).toBe(beat);
  });

  it('counts tempo in quarter notes', () => {
    expect(getSecondsPerSixteenth(60)).toBe(0.25);
  });
});

describe('getSongLength', () => {
  it('rounds up to whole bars, by whichever half is longer', () => {
    expect(getSongLength({ timeSignature: '4/4', melody: [note('a', 60, 17)], chords: [] })).toBe(32);
    expect(getSongLength({ timeSignature: '3/4', melody: [], chords: [chord('c', 12, 12)] })).toBe(24);
  });

  it('is one bar when empty', () => {
    expect(getSongLength({ timeSignature: '3/4', melody: [], chords: [] })).toBe(12);
  });
});

describe('getSongEvents', () => {
  it('skips rests but keeps their time', () => {
    const events = getSongEvents({ melody: [note('a', 60, 4), note('b', null, 4), note('c', 62, 4)], chords: [] });
    expect(events.map((e) => [e.start, e.length])).toEqual([[0, 4], [8, 4]]);
  });

  it('plays repeated notes separately unless they are tied', () => {
    const repeated = [note('a', 60, 4), note('b', 60, 4), note('c', 60, 8)];
    expect(getSongEvents({ melody: repeated, chords: [] })).toHaveLength(3);
    const tied = repeated.map((n) => ({ ...n, isTied: true }));
    expect(getSongEvents({ melody: tied, chords: [] })).toEqual([{ type: 'note', start: 0, length: 16, midi: 60 }]);
  });

  it('ignores a tie between different notes', () => {
    expect(getSongEvents({ melody: [note('a', 60, 4), note('b', 62, 4, true)], chords: [] })).toHaveLength(2);
  });

  it('holds tied chords as one strum', () => {
    const events = getSongEvents({ melody: [], chords: [chord('a', 0, 16), chord('b', 16, 8, 'C', true)] });
    expect(events).toHaveLength(1);
    expect(events[0].length).toBe(24);
  });

  it('puts melody and chords in time order', () => {
    const events = getSongEvents({ melody: [note('a', 60, 8), note('b', 62, 8)], chords: [chord('c', 4, 4)] });
    expect(events.map((e) => e.start)).toEqual([0, 4, 8]);
  });
});

describe('isChordTied', () => {
  it('needs the blocks to touch and match', () => {
    expect(isChordTied([chord('a', 0, 8), chord('b', 8, 8, 'C', true)], 1)).toBe(true);
    expect(isChordTied([chord('a', 0, 4), chord('b', 8, 8, 'C', true)], 1)).toBe(false);
    expect(isChordTied([chord('a', 0, 8), chord('b', 8, 8, 'G', true)], 1)).toBe(false);
    expect(isChordTied([chord('a', 0, 8, 'C', true)], 0)).toBe(false);
  });
});

describe('finding what is at a time', () => {
  const melody = [note('a', 60, 4), note('b', 62, 4)];
  const chords = [chord('c', 4, 4)];

  it('starts at a boundary and ends before the next', () => {
    expect(getNoteAt(melody, 3.99)?.id).toBe('a');
    expect(getNoteAt(melody, 4)?.id).toBe('b');
    expect(getNoteAt(melody, 8)).toBeNull();
  });

  it('is null in a gap between chords', () => {
    expect(getChordAt(chords, 0)).toBeNull();
    expect(getChordAt(chords, 4)?.id).toBe('c');
  });
});

describe('getNotePosition', () => {
  it('uses the chord shape when the note is in it', () => {
    const cMajor: GuitarStringState = { ...EMPTY, 1: 3, 2: 2, 3: 0, 4: 1, 5: 0 };
    expect(getNotePosition(60, STANDARD_TUNING, cMajor, FRET_COUNT)).toEqual({ stringIndex: 4, fret: 1 });
  });

  it('otherwise stays close to the chord', () => {
    const highChord: GuitarStringState = { ...EMPTY, 2: 10, 3: 9, 4: 8, 5: 8 };
    expect(getNotePosition(69, STANDARD_TUNING, highChord, FRET_COUNT)).toEqual({ stringIndex: 4, fret: 10 });
  });

  it('is null for notes the guitar cannot play', () => {
    expect(getNotePosition(30, STANDARD_TUNING, EMPTY, FRET_COUNT)).toBeNull();
  });
});
