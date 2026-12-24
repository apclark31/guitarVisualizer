import { beforeEach, describe, expect, it, vi } from 'vitest';

const DROP_C = ['C2', 'G2', 'C3', 'F3', 'A3', 'D4'];
const CUSTOM = ['C2', 'F#2', 'C3', 'F3', 'A3', 'D4'];
const EMPTY = { 0: null, 1: null, 2: null, 3: null, 4: null, 5: null };
let saved: Map<string, string>;

/** Load fresh copies of the stores, as a page reload would */
async function reload() {
  vi.resetModules();
  const { useSharedStore } = await import('./useSharedStore');
  const { useMusicStore } = await import('../../apps/chords/store/useMusicStore');
  return { shared: useSharedStore, music: useMusicStore };
}

beforeEach(() => {
  saved = new Map();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => saved.get(key) ?? null,
    setItem: (key: string, value: string) => void saved.set(key, value),
  });
});

describe('remembered tuning', () => {
  it.each([['Drop C', DROP_C], ['Custom', CUSTOM]])('restores %s after a reload', async (name, notes) => {
    (await reload()).shared.getState().setTuning([...notes], name);
    const { tuning, tuningName } = (await reload()).shared.getState();
    expect({ tuning, tuningName }).toEqual({ tuning: notes, tuningName: name });
  });

  it('goes back to standard when standard is chosen', async () => {
    const { shared } = await reload();
    shared.getState().setTuning([...DROP_C], 'Drop C');
    shared.getState().setTuning(['E2', 'A2', 'D3', 'G3', 'B3', 'E4'], 'Standard');
    expect((await reload()).shared.getState().tuningName).toBe('Standard');
  });

  it('ignores a damaged saved value', async () => {
    saved.set('fret-atlas-tuning', 'nonsense');
    expect((await reload()).shared.getState().tuningName).toBe('Standard');
  });

  it('opens a standard-tuning link in standard, and keeps the saved tuning', async () => {
    (await reload()).shared.getState().setTuning([...DROP_C], 'Drop C');
    const { shared, music } = await reload();
    music.getState().restoreFromUrl({ guitarState: { ...EMPTY, 1: 3, 2: 2, 3: 0, 4: 1, 5: 0 }, root: 'C', quality: 'Major', voicingIndex: 0 });
    expect(shared.getState().tuningName).toBe('Standard');
    expect((await reload()).shared.getState().tuningName).toBe('Drop C');
  });
});

describe('older shared links', () => {
  it('shows the shared shape even if its position in the list has changed', async () => {
    const { music } = await reload();
    const guitarState = { ...EMPTY, 0: 8, 1: 10, 2: 10, 3: 9, 4: 8, 5: 8 };
    music.getState().restoreFromUrl({ guitarState, root: 'C', quality: 'Major', voicingIndex: 0 });
    expect(music.getState().guitarStringState).toEqual(guitarState);
  });
});
