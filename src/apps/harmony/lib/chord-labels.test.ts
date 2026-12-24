import { describe, expect, it } from 'vitest';
import { getChordName, getChordNumeral } from './chord-labels';

const A_MINOR = { root: 'A', type: 'minor' } as const;
const C_MAJOR = { root: 'C', type: 'major' } as const;

describe('getChordName', () => {
  it.each([['C', 'Major', 'C'], ['A', 'Minor', 'Am'], ['G', 'Dominant 7', 'G7'], ['D', 'Minor 7', 'Dm7']])(
    '%s %s is %s',
    (root, quality, name) => expect(getChordName(root, quality)).toBe(name)
  );
});

describe('getChordNumeral', () => {
  it('matches diatonic chords', () => {
    expect(getChordNumeral('D', 'Minor', C_MAJOR)).toBe('ii');
    expect(getChordNumeral('G', 'Dominant 7', C_MAJOR)).toBe('V7');
    expect(getChordNumeral('B', 'Diminished', C_MAJOR)).toBe('vii°');
  });

  it('follows the chord when it differs from the key', () => {
    expect(getChordNumeral('D', 'Major', A_MINOR)).toBe('IV');
    expect(getChordNumeral('E', 'Dominant 7', A_MINOR)).toBe('V7');
  });

  it('tells the sevenths apart', () => {
    expect(getChordNumeral('C', 'Major 7', C_MAJOR)).toBe('Imaj7');
    expect(getChordNumeral('B', 'Minor 7♭5', A_MINOR)).toBe('iiø7');
    expect(getChordNumeral('D', 'Minor 7', C_MAJOR)).toBe('ii7');
  });

  it('ignores how the root is spelled', () => {
    expect(getChordNumeral('Bb', 'Dominant 7', { root: 'D', type: 'minor' })).toBe('VI7');
  });

  it('is empty for roots outside the key', () => {
    expect(getChordNumeral('F#', 'Major', C_MAJOR)).toBe('');
  });
});
