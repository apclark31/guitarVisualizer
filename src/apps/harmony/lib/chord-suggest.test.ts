import { describe, expect, it } from 'vitest';
import { STANDARD_TUNING } from '../../../shared/config/constants';
import { getChordVoicings } from '../store/useSongStore';
import { getChordsInKey, getChordsWithMelody, getChordTones, getHeardNotes } from './chord-suggest';

const C_MAJOR = { root: 'C', type: 'major' } as const;
const base = { key: C_MAJOR, tuning: STANDARD_TUNING, getVoicings: getChordVoicings, heard: [], before: null };
const names = (chords: readonly { root: string; quality: string }[]) => chords.map((c) => `${c.root} ${c.quality}`);

describe('melody notes heard during a chord', () => {
  it('skip rests, and count only the time that overlaps', () => {
    const melody = [{ id: 'a', midi: 60, length: 4 }, { id: 'b', midi: null, length: 2 }, { id: 'c', midi: 67, length: 8 }];
    expect(getHeardNotes(melody, 2, 8)).toEqual([{ midi: 60, length: 2 }, { midi: 67, length: 4 }]);
    expect(getHeardNotes(melody, 4, 2)).toEqual([]);
  });
});

describe('chords with a melody note', () => {
  it('all contain it, plain triads of the key among them', () => {
    const chords = getChordsWithMelody({ ...base, heard: [{ midi: 67, length: 4 }] });
    for (const { root, frets } of chords) expect(getChordTones(root, frets, STANDARD_TUNING)).toContain(7);
    expect(names(chords)).toEqual(expect.arrayContaining(['C Major', 'E Minor', 'G Major', 'A Minor 7']));
    expect(names(chords)).not.toContain('F Major');
    expect(new Set(names(chords)).size).toBe(chords.length);
  });

  it('put those that hold the whole phrase first', () => {
    const heard = [{ midi: 67, length: 4 }, { midi: 71, length: 4 }, { midi: 74, length: 4 }];
    expect(names(getChordsWithMelody({ ...base, heard }))[0]).toBe('G Major');
  });

  it('look outside the key for a note that is not in it', () => {
    const chords = names(getChordsWithMelody({ ...base, heard: [{ midi: 63, length: 4 }] }));
    expect(chords).toEqual(expect.arrayContaining(['C Minor', 'F Dominant 7']));
  });

  it('are none without a melody', () => {
    expect(getChordsWithMelody(base)).toEqual([]);
  });
});

describe('chords of the key', () => {
  it('are a triad and a seventh on each degree', () => {
    expect(names(getChordsInKey(base))).toEqual([
      'C Major', 'C Major 7', 'D Minor', 'D Minor 7', 'E Minor', 'E Minor 7', 'F Major', 'F Major 7',
      'G Major', 'G Dominant 7', 'A Minor', 'A Minor 7', 'B Diminished', 'B Minor 7♭5',
    ]);
  });

  it('include the major V in a minor key', () => {
    expect(names(getChordsInKey({ ...base, key: { root: 'A', type: 'minor' } }))).toEqual(expect.arrayContaining(['E Minor', 'E Major', 'E Dominant 7']));
  });

  it('choose a voicing close to the chord before', () => {
    const near = getChordsInKey(base)[0];
    const high = getChordsInKey({ ...base, before: [8, 10, 10, 9, 8, 8] })[0];
    expect(Math.max(...near.frets.map(Number))).toBeLessThan(Math.max(...high.frets.map(Number)));
  });
});
