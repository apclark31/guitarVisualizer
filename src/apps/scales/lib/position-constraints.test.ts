/**
 * Rules every scale position must follow in every built-in tuning.
 *
 * These exist because positions were once built as if every tuning had standard
 * string spacing, so shapes in drop and open tunings jumped an octave mid-pattern.
 */
import { Note } from '@tonaljs/tonal';
import { describe, expect, it } from 'vitest';
import { FRET_COUNT, STANDARD_TUNING, TUNING_PRESETS } from '../../../shared/config/constants';
import { getScale, SCALE_TYPE_DISPLAY } from './scale-data';
import { getScalePositions, type ScalePosition } from './scale-positions';

const ROOTS = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const SCALE_TYPES = Object.keys(SCALE_TYPE_DISPLAY) as Array<keyof typeof SCALE_TYPE_DISPLAY>;

/** Furthest the middle of the hand may move between neighboring strings */
const MAX_SHIFT = 5;

function fretsByString(position: ScalePosition): number[][] {
  return [0, 1, 2, 3, 4, 5].map((stringIndex) =>
    position.notes
      .filter((n) => n.stringIndex === stringIndex)
      .map((n) => n.fret)
      .sort((a, b) => a - b)
  );
}

function shape(root: string, type: keyof typeof SCALE_TYPE_DISPLAY, tuning: readonly string[], number: number) {
  const position = getScalePositions(getScale(root, type)!, tuning, 'boxes').find((p) => p.number === number)!;
  return fretsByString(position).map((frets) => frets.join('-')).join(' | ');
}

describe.each(TUNING_PRESETS.map(({ name, notes }) => ({ name, notes })))('$name', ({ notes }) => {
  const all = ROOTS.flatMap((root) =>
    SCALE_TYPES.flatMap((type) => {
      const scale = getScale(root, type)!;
      return getScalePositions(scale, notes, 'boxes').map((position) => ({
        label: `${root} ${type} #${position.number}`,
        type,
        scale,
        position,
      }));
    })
  );

  it('keeps every position under one hand', () => {
    const broken = all.filter(({ position }) => {
      const middles = fretsByString(position)
        .filter((frets) => frets.length > 0)
        .map((frets) => (frets[0] + frets[frets.length - 1]) / 2);
      return middles.some((middle, i) => i > 0 && Math.abs(middle - middles[i - 1]) > MAX_SHIFT);
    });
    expect(broken.map(({ label }) => label)).toEqual([]);
  });

  it('stays on the neck', () => {
    const broken = all.filter(({ position }) =>
      position.notes.some((n) => n.fret < 0 || n.fret > FRET_COUNT)
    );
    expect(broken.map(({ label }) => label)).toEqual([]);
  });

  it('plays every scale note in order without skipping any', () => {
    const open = notes.map((note) => Note.chroma(note)!);
    const broken = all.filter(({ type, scale, position }) => {
      // The blue note is only added where it falls inside the pentatonic box
      if (type === 'blues') return false;
      const chromas = scale.notes.map((note) => Note.chroma(note));
      const strings = fretsByString(position);
      const played = strings.flatMap((frets, s) => frets.map((fret) => (open[s] + fret) % 12));
      return played.some((chroma, i) => {
        if (i === 0) return false;
        const previous = chromas.indexOf(played[i - 1]);
        return chroma !== chromas[(previous + 1) % chromas.length];
      });
    });
    // Shapes at the top of the neck are trimmed, so ignore ones that touch the last frets
    const untrimmed = broken.filter(({ position }) => position.endFret < FRET_COUNT - 2);
    expect(untrimmed.map(({ label }) => label)).toEqual([]);
  });
});

describe('known shapes', () => {
  it('C Lydian in Drop C continues on the open string (reported bug)', () => {
    const dropC = TUNING_PRESETS.find((t) => t.name === 'Drop C')!.notes;
    expect(shape('C', 'lydian', dropC, 1)).toBe('2-4-6 | 0-2-4 | 0-2-4 | 1-2-4 | 2-3-5 | 2-4-5');
  });

  it('keeps the familiar standard-tuning boxes', () => {
    expect(shape('A', 'minor-pentatonic', STANDARD_TUNING, 1)).toBe('5-8 | 5-7 | 5-7 | 5-7 | 5-8 | 5-8');
    expect(shape('G', 'major', STANDARD_TUNING, 1)).toBe('3-5-7 | 3-5-7 | 4-5-7 | 4-5-7 | 5-7-8 | 5-7-8');
  });
});
