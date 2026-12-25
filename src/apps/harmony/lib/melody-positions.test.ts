import { describe, expect, it } from 'vitest';
import { FRET_COUNT, STANDARD_TUNING } from '../../../shared/config/constants';
import type { MelodyNote } from '../types/song';
import { getExampleById } from './build-song';
import { getMelodyPositions } from './melody-positions';

const notes = (...midis: (number | null)[]): MelodyNote[] => midis.map((midi, i) => ({ id: `n${i}`, midi, length: 4 }));
const place = (melody: MelodyNote[]) => getMelodyPositions(melody, STANDARD_TUNING, FRET_COUNT);

describe('places for a melody', () => {
  it('keep the blues lick in one area instead of running along a string', () => {
    const { melody } = getExampleById('slow-burn-blues')!;
    // The lick without its open first note
    const frets = melody.slice(1, 7).map((n) => place(melody).get(n.id)!.fret);
    expect(Math.max(...frets) - Math.min(...frets)).toBeLessThanOrEqual(4);
  });

  it('leave a note where the player put it, and bring the others closer', () => {
    const melody = notes(64, 67, 69);
    melody[1].position = { stringIndex: 2, fret: 17 };
    const positions = place(melody);
    expect(positions.get('n1')).toEqual({ stringIndex: 2, fret: 17 });
    expect(positions.get('n2')!.fret).toBeGreaterThan(8);
  });

  it('ignore a choice that another tuning made impossible', () => {
    const melody = notes(64);
    melody[0].position = { stringIndex: 0, fret: 3 };
    expect(place(melody).get('n0')).not.toEqual({ stringIndex: 0, fret: 3 });
  });

  it('hold a tied note in the same place', () => {
    const melody = notes(64, 64, 76);
    melody[1].isTied = true;
    const positions = place(melody);
    expect(positions.get('n1')).toEqual(positions.get('n0'));
  });

  it('skip rests and notes that are off the neck', () => {
    expect([...place(notes(null, 60, 20, 62)).keys()].sort()).toEqual(['n1', 'n3']);
    expect(place([]).size).toBe(0);
  });
});
