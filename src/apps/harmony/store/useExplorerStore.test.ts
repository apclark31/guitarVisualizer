import { beforeEach, describe, expect, it, vi } from 'vitest';
import { deleteNote, repeatNote, setPitch } from '../lib/melody-edit';

const SPOT = { stringIndex: 4, fret: 1 } as const;
const C_MAJOR = { root: 'C', type: 'major' } as const;
let storage: Map<string, string>;

/** Load a fresh copy of the store, as a page reload would */
async function reload() {
  vi.resetModules();
  return (await import('./useExplorerStore')).useExplorerStore;
}

beforeEach(() => {
  storage = new Map();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => void storage.set(key, value),
  });
});

const pitches = (store: Awaited<ReturnType<typeof reload>>) => store.getState().song?.melody.map((n) => n.midi);

describe('your own melody', () => {
  it('starts empty and is only saved once it has a note', async () => {
    const store = await reload();
    expect(store.getState().song).toBeNull();
    store.getState().startSong(C_MAJOR, '3/4');
    expect(store.getState().savedSongs).toEqual([]);
    store.getState().fillSlot({ midi: 60, position: SPOT });
    store.getState().fillSlot({ midi: 62, position: SPOT });
    expect(store.getState().savedSongs.map((s) => [s.name, s.timeSignature])).toEqual([['My melody', '3/4']]);
  });

  it('is open again after a reload', async () => {
    const before = await reload();
    before.getState().startSong(C_MAJOR, '4/4');
    before.getState().fillSlot({ midi: 60, position: SPOT });
    before.getState().fillSlot({ midi: 64, position: SPOT });
    before.getState().setTempo(140);
    const after = await reload();
    expect(pitches(after)).toEqual([60, 64]);
    expect(after.getState().song?.tempo).toBe(140);
  });

  it('gives a second one another name', async () => {
    const store = await reload();
    for (let i = 0; i < 2; i++) {
      store.getState().startSong(C_MAJOR, '4/4');
      store.getState().fillSlot({ midi: 60, position: SPOT });
    }
    expect(store.getState().savedSongs.map((s) => s.name)).toEqual(['My melody 2', 'My melody']);
  });
});

describe('examples', () => {
  it('become your copy on the first edit, once', async () => {
    const store = await reload();
    store.getState().openExample('blue-hour');
    const { openCount } = store.getState();
    store.getState().editMelody(repeatNote);
    store.getState().editMelody(repeatNote);
    expect(store.getState().savedSongs.map((s) => s.name)).toEqual(['Blue Hour, my version']);
    expect(store.getState().openCount).toBe(openCount);
    store.getState().openExample('blue-hour');
    expect(store.getState().song?.melody.length).toBe(store.getState().savedSongs[0].melody.length - 2);
  });

  it('are not copied by changing the tempo or a voicing', async () => {
    const store = await reload();
    store.getState().openExample('blue-hour');
    store.getState().setTempo(90);
    store.getState().setVoicingIndex(store.getState().song!.chords[0].id, 1);
    expect(store.getState().savedSongs).toEqual([]);
  });
});

describe('undo', () => {
  it('steps back through edits, keeping tempo and name', async () => {
    const store = await reload();
    store.getState().startSong(C_MAJOR, '4/4');
    store.getState().fillSlot({ midi: 60, position: SPOT });
    store.getState().fillSlot({ midi: 62, position: SPOT });
    store.getState().select(store.getState().song!.melody[1].id, null);
    store.getState().editMelody((m, i) => setPitch(m, i, 65));
    store.getState().setTempo(150);
    store.getState().renameSong(store.getState().song!.id, 'Riff');
    store.getState().undo();
    expect(pitches(store)).toEqual([60, 62]);
    for (let i = 0; i < 3; i++) store.getState().undo();
    expect(pitches(store)).toEqual([]);
    expect([store.getState().song?.tempo, store.getState().song?.name]).toEqual([150, 'Riff']);
  });

  it('goes back to what was selected', async () => {
    const store = await reload();
    store.getState().startSong(C_MAJOR);
    store.getState().fillSlot({ midi: 60 });
    store.getState().fillSlot({ midi: 62 });
    store.getState().undo();
    expect([store.getState().slot?.index, store.getState().selectedNoteId]).toEqual([1, null]);
    const { id } = store.getState().song!.melody[0];
    store.getState().select(id, null);
    store.getState().editMelody(deleteNote);
    store.getState().undo();
    expect([store.getState().slot, store.getState().selectedNoteId]).toEqual([null, id]);
  });
});

describe('the empty slot', () => {
  it('waits for the first note, then moves on, keeping its length', async () => {
    const store = await reload();
    store.getState().startSong(C_MAJOR);
    expect(store.getState().slot).toEqual({ index: 0, length: 4 });
    store.getState().setSlotLength(2);
    store.getState().fillSlot({ midi: 60 });
    store.getState().fillSlot({ midi: null });
    expect(store.getState().slot).toEqual({ index: 2, length: 2 });
    expect(store.getState().song?.melody.map((n) => n.length)).toEqual([2, 2]);
  });

  it('keeps inserting in order in the middle', async () => {
    const store = await reload();
    store.getState().startSong(C_MAJOR);
    [60, 67].forEach((midi) => store.getState().fillSlot({ midi }));
    store.getState().openSlot(1);
    [62, 64].forEach((midi) => store.getState().fillSlot({ midi }));
    expect(pitches(store)).toEqual([60, 62, 64, 67]);
  });

  it('closes when a note is selected, and opens when the last note goes', async () => {
    const store = await reload();
    store.getState().startSong(C_MAJOR);
    store.getState().fillSlot({ midi: 60 });
    store.getState().select(store.getState().song!.melody[0].id, null);
    expect(store.getState().slot).toBeNull();
    store.getState().editMelody(deleteNote);
    expect(store.getState().slot?.index).toBe(0);
  });

  it('is at the end when your melody opens again, but not in an example', async () => {
    const before = await reload();
    before.getState().startSong(C_MAJOR);
    before.getState().fillSlot({ midi: 60 });
    const store = await reload();
    expect(store.getState().slot?.index).toBe(1);
    store.getState().openExample('blue-hour');
    expect(store.getState().slot).toBeNull();
  });
});

describe('saved songs', () => {
  it('can be deleted, which closes it', async () => {
    const store = await reload();
    store.getState().startSong(C_MAJOR, '4/4');
    store.getState().fillSlot({ midi: 60, position: SPOT });
    store.getState().deleteSong(store.getState().song!.id);
    expect([store.getState().song, store.getState().savedSongs]).toEqual([null, []]);
    expect((await reload()).getState().savedSongs).toEqual([]);
  });

  it('skips entries it cannot read and keeps the rest', async () => {
    const before = await reload();
    before.getState().startSong(C_MAJOR, '4/4');
    before.getState().fillSlot({ midi: 60, position: SPOT });
    const stored = JSON.parse(storage.get('fret-atlas-songs')!);
    storage.set('fret-atlas-songs', JSON.stringify({ ...stored, songs: [{ id: 'broken' }, null, ...stored.songs] }));
    expect((await reload()).getState().savedSongs).toHaveLength(1);
    storage.set('fret-atlas-songs', 'not json');
    expect((await reload()).getState().savedSongs).toEqual([]);
  });

  it('keeps working, and says so, when the browser refuses to save', async () => {
    vi.stubGlobal('localStorage', {
      getItem: () => null,
      setItem: () => { throw new Error('full'); },
    });
    const store = await reload();
    store.getState().startSong(C_MAJOR, '4/4');
    store.getState().fillSlot({ midi: 60, position: SPOT });
    expect([pitches(store), store.getState().canSave]).toEqual([[60], false]);
  });
});

describe('key', () => {
  it('starts a melody when nothing is open', async () => {
    const store = await reload();
    store.getState().setKey({ root: 'G', type: 'major' });
    expect(store.getState().song?.key.root).toBe('G');
  });

  it('moves undo steps too, so undo stays in the new key', async () => {
    const store = await reload();
    store.getState().startSong(C_MAJOR);
    store.getState().fillSlot({ midi: 60, position: SPOT });
    store.getState().fillSlot({ midi: 64, position: SPOT });
    store.getState().setKey({ root: 'D', type: 'major' });
    store.getState().undo();
    expect([pitches(store), store.getState().song?.key.root]).toEqual([[62], 'D']);
  });
});
