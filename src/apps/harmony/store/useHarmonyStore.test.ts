import { beforeEach, describe, expect, it } from 'vitest';
import { useSharedStore } from '../../../shared/store';
import { useHarmonyStore } from './useHarmonyStore';

const store = () => useHarmonyStore.getState();
const summary = () => store().progression.map((c) => [c.root, c.numeral, c.start, c.length]);

beforeEach(() => {
  useSharedStore.getState().setKeyContext({ root: 'C', type: 'major' });
  store().clearProgression();
});

describe('a progression on the timeline', () => {
  it('opens shared links with one bar per chord', () => {
    store().restoreFromUrl({ degrees: [1, 5, 6, 4], tempo: 90 });
    expect(summary()).toEqual([['C', 'I', 0, 16], ['G', 'V', 16, 16], ['A', 'vi', 32, 16], ['F', 'IV', 48, 16]]);
    expect(store().tempo).toBe(90);
  });

  it('closes the gap when a chord is removed', () => {
    store().loadPreset('pop-1564');
    store().removeChord(store().progression[1].id);
    expect(summary().map(([root, , start]) => [root, start])).toEqual([['C', 0], ['A', 16], ['F', 32]]);
  });

  it('gives every chord its own id, also after removing one', () => {
    [1, 5, 6].forEach(store().addChord);
    store().removeChord(store().progression[0].id);
    store().addChord(6);
    expect(new Set(store().progression.map((c) => c.id)).size).toBe(3);
  });

  it('keeps chords from outside the key', () => {
    store().addCustomChord('E', 'Dominant 7');
    expect(store().progression[0]).toMatchObject({ root: 'E', quality: 'Dominant 7', degree: 0, start: 0 });
  });
});
