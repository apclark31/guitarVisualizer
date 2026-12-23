import { describe, expect, it } from 'vitest';
import source from './guitar.json';
import { chordsDb } from './index';

describe('guitar.min.json', () => {
  it('matches guitar.json (if not, run node scripts/build-chords-db.mjs)', () => {
    const expected = Object.fromEntries(
      Object.entries(source.chords).map(([key, entries]) => [
        key,
        entries.map(({ suffix, positions }) => ({
          suffix,
          positions: positions.map(({ frets, baseFret }) => ({ frets, baseFret })),
        })),
      ])
    );
    expect(chordsDb.chords).toEqual(expected);
  });
});
