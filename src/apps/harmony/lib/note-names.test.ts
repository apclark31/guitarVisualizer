import { expect, it } from 'vitest';
import { getNoteName } from './note-names';

it.each([
  [70, 'F', 'major', 'Bb'], [70, 'B', 'major', 'A#'], [70, 'D', 'minor', 'Bb'],
  [61, 'F', 'major', 'Db'], [61, 'C', 'major', 'C#'], [60, 'C', 'major', 'C'],
] as const)('spells %i in %s %s as %s', (midi, root, type, name) => {
  expect(getNoteName(midi, { root, type })).toBe(name);
});
