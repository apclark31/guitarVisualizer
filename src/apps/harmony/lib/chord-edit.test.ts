import { describe, expect, it } from 'vitest';
import type { ChordBlock } from '../types/song';
import {
  changeChord, deleteChord, insertChord, repeatChord, restChord, setChordLength, toggleChordTie,
} from './chord-edit';

const chord = (root: string, start: number, length = 4): ChordBlock =>
  ({ id: root, root, start, length, quality: 'Major', voicingIndex: 0 });
const SONG = [chord('C', 0), chord('G', 4), chord('A', 8)];
const show = (chords: ChordBlock[]) => chords.map((c) => `${c.root}${c.isTied ? '~' : ''}@${c.start}+${c.length}`).join(' ');
const D = { root: 'D', quality: 'Minor', voicingIndex: 0 };

describe('without a melody, later chords move along', () => {
  it('when a chord gets longer or shorter', () => {
    expect(show(setChordLength(SONG, 'C', 8, false).chords)).toBe('C@0+8 G@8+4 A@12+4');
    expect(show(setChordLength(SONG, 'G', 2, false).chords)).toBe('C@0+4 G@4+2 A@6+4');
  });
  it('when one is added in the middle, but only as far as needed', () => {
    expect(show(insertChord(SONG, { ...D, start: 4, length: 4 }, false).chords)).toBe('C@0+4 D@4+4 G@8+4 A@12+4');
    const gap = [chord('C', 0), chord('A', 6)];
    expect(show(insertChord(gap, { ...D, start: 4, length: 4 }, false).chords)).toBe('C@0+4 D@4+4 A@8+4');
  });
  it('when one is deleted, which selects the one before', () => {
    const result = deleteChord(SONG, 'G', false);
    expect([show(result.chords), result.selectedId]).toEqual(['C@0+4 A@4+4', 'C']);
  });
});

describe('under a melody, chords keep their place', () => {
  it('a longer chord takes room from the next ones', () => {
    expect(show(setChordLength(SONG, 'C', 6, true).chords)).toBe('C@0+6 G@6+2 A@8+4');
    expect(show(setChordLength(SONG, 'C', 8, true).chords)).toBe('C@0+8 A@8+4');
  });
  it('a shorter, deleted or added chord moves nothing', () => {
    expect(show(setChordLength(SONG, 'C', 2, true).chords)).toBe('C@0+2 G@4+4 A@8+4');
    expect(show(deleteChord(SONG, 'G', true).chords)).toBe('C@0+4 A@8+4');
    expect(show(insertChord(SONG, { ...D, start: 4, length: 4 }, true).chords)).toBe('C@0+4 D@4+4 A@8+4');
  });
});

describe('ties and rests', () => {
  it('a tie adds a held copy, then toggles', () => {
    const tied = toggleChordTie(SONG, 'A', false);
    expect(show(tied.chords)).toBe('C@0+4 G@4+4 A@8+4 A~@12+4');
    expect(show(toggleChordTie(tied.chords, 'A', false).chords)).toBe('C@0+4 G@4+4 A@8+4 A@12+4');
  });
  it('changing a tied chord changes all of it, and Repeat goes after it', () => {
    const { chords } = toggleChordTie(SONG, 'A', false);
    expect(show(changeChord(chords, 'A', D).chords)).toBe('C@0+4 G@4+4 D@8+4 D~@12+4');
    expect(show(repeatChord(chords, 'A', false).chords)).toBe('C@0+4 G@4+4 A@8+4 A~@12+4 A@16+4');
  });
  it('a tie is dropped when a rest breaks it', () => {
    const { chords } = toggleChordTie(SONG, 'A', false);
    expect(show(restChord(chords, 'A').chords)).toBe('C@0+4 G@4+4 A@12+4');
  });
});
