import { describe, expect, it } from 'vitest';
import type { MelodyNote, Song } from '../types/song';
import {
  changeKey, deleteNote, getKeyChromas, getTiedRange, insertNote, isDotted, makeRest, repeatNote, setLength, setPitch, stepPitch, toggleDot, toggleTie,
} from './melody-edit';

const melodyOf = (...pitches: (number | null | string)[]): MelodyNote[] =>
  pitches.map((p, i) => ({
    id: `n${i}`, length: 4,
    midi: typeof p === 'string' ? Number(p.replace('~', '')) : p,
    isTied: typeof p === 'string',
  }));
const show = (melody: readonly MelodyNote[]) => melody.map((n) => `${n.midi ?? '-'}${n.isTied ? '~' : ''}`).join(' ');
const SPOT = { stringIndex: 4, fret: 1 } as const;

describe('lengths', () => {
  it('dots and undots', () => {
    expect([2, 4, 8, 16].map(toggleDot)).toEqual([3, 6, 12, 24]);
    expect([3, 6, 12, 24].map(toggleDot)).toEqual([2, 4, 8, 16]);
    expect(toggleDot(1)).toBe(1);
    expect(isDotted(5)).toBe(false);
  });

  it('changes only the selected note', () => {
    expect(setLength(melodyOf(60, 62), 1, 8).melody.map((n) => n.length)).toEqual([4, 8]);
  });
});

describe('adding and removing', () => {
  it('fills the slot and moves later notes along', () => {
    const { melody, selected } = insertNote(melodyOf(60, 62), 1, { midi: 64, position: SPOT, length: 8 });
    expect(show(melody)).toBe('60 64 62');
    expect([selected, melody[1].length, melody[1].position]).toEqual([1, 8, SPOT]);
  });

  it('works at the start, at the end, and in an empty melody', () => {
    const rest = { midi: null, length: 4 };
    expect(show(insertNote(melodyOf(60), 0, rest).melody)).toBe('- 60');
    expect(show(insertNote(melodyOf(60), 1, rest).melody)).toBe('60 -');
    expect(show(insertNote([], 0, { midi: 60, length: 4 }).melody)).toBe('60');
  });

  it('gives every new note its own id', () => {
    const once = repeatNote(melodyOf(60), 0).melody;
    const twice = repeatNote(once, 1).melody;
    expect(new Set(twice.map((n) => n.id)).size).toBe(3);
  });

  it('leaves a rest where a note was deleted, which can be deleted too', () => {
    const { melody, selected } = deleteNote(melodyOf(60, 62, 64), 1);
    expect([show(melody), selected]).toEqual(['60 - 64', 1]);
    expect(show(deleteNote(melody, 1).melody)).toBe('60 64');
  });

  it('goes back to the slot when the last note is deleted, keeping its length', () => {
    const melody = setLength(melodyOf(60, 62), 1, 2).melody;
    expect(deleteNote(melody, 1)).toEqual({ melody: melody.slice(0, 1), selected: -1, slotLength: 2 });
  });
});

describe('ties', () => {
  it('ties to a matching note before, then unties', () => {
    const tied = toggleTie(melodyOf(60, 60), 1);
    expect(show(tied.melody)).toBe('60 60~');
    expect(show(toggleTie(tied.melody, 1).melody)).toBe('60 60');
  });

  it('works from the first of the two as well', () => {
    expect(show(toggleTie(melodyOf(60, 60), 0).melody)).toBe('60 60~');
  });

  it('adds a tied copy when nothing matches', () => {
    const { melody, selected } = toggleTie(melodyOf(60, 62), 0);
    expect([show(melody), selected]).toEqual(['60 60~ 62', 1]);
  });

  it('changes the pitch of the whole tied group', () => {
    const melody = melodyOf(60, '60~', '60~', 62);
    expect(getTiedRange(melody, 1)).toEqual([0, 2]);
    expect(show(setPitch(melody, 1, 64).melody)).toBe('64 64~ 64~ 62');
  });

  it('drops a tie when its partner goes away', () => {
    expect(show(makeRest(melodyOf(60, '60~'), 0).melody)).toBe('- 60');
    expect(show(deleteNote(melodyOf(60, '60~'), 0).melody)).toBe('- 60');
    expect(show(insertNote(melodyOf(60, '60~'), 1, { midi: 62, length: 4 }).melody)).toBe('60 62 60');
  });

  it('repeats after the tied group, as a new attack', () => {
    const { melody, selected } = repeatNote(melodyOf(60, '60~', 62), 0);
    expect([show(melody), selected]).toEqual(['60 60~ 60 62', 2]);
  });
});

describe('stepping through the key', () => {
  const playable = (midi: number) => midi >= 40 && midi <= 81;
  const cMajor = getKeyChromas({ root: 'C', type: 'major' });

  it('skips notes outside the key', () => {
    expect(stepPitch(64, 1, cMajor, playable)).toBe(65);
    expect(stepPitch(65, 1, cMajor, playable)).toBe(67);
    expect(stepPitch(60, -1, cMajor, playable)).toBe(59);
  });

  it('comes back into the key from outside it', () => {
    expect(stepPitch(66, 1, cMajor, playable)).toBe(67);
  });

  it('stops at the end of the neck', () => {
    expect(stepPitch(81, 1, cMajor, playable)).toBeNull();
    expect(stepPitch(40, -1, cMajor, playable)).toBeNull();
  });

  it('knows flat and minor keys', () => {
    expect(getKeyChromas({ root: 'Bb', type: 'major' })).toEqual([10, 0, 2, 3, 5, 7, 9]);
    expect(getKeyChromas({ root: 'A', type: 'minor' })).toEqual([9, 11, 0, 2, 4, 5, 7]);
  });
});

describe('changing key', () => {
  const song: Song = {
    id: 's', name: 'S', key: { root: 'C', type: 'major' }, timeSignature: '4/4', tempo: 100,
    melody: melodyOf(60, null, 67),
    chords: [{ id: 'c', start: 0, length: 16, root: 'E', quality: 'Minor', voicingIndex: 2 }],
  };
  const playable = (midi: number) => midi >= 40 && midi <= 81;

  it('moves melody and chords together, the shortest way', () => {
    const up = changeKey(song, { root: 'D', type: 'major' }, playable);
    expect([show(up.melody), up.chords[0].root]).toEqual(['62 - 69', 'F#']);
    const down = changeKey(song, { root: 'Bb', type: 'major' }, playable);
    expect([show(down.melody), down.chords[0].root]).toEqual(['58 - 65', 'D']);
  });

  it('goes the other way when the notes would leave the neck', () => {
    const low = { ...song, melody: melodyOf(41) };
    expect(show(changeKey(low, { root: 'Bb', type: 'major' }, playable).melody)).toBe('51');
  });

  it('keeps the notes between major and minor', () => {
    const relative = changeKey(song, { root: 'A', type: 'minor' }, playable);
    expect([show(relative.melody), relative.key.root]).toEqual(['60 - 67', 'A']);
  });
});
