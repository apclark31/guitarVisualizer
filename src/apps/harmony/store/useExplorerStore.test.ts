import { beforeEach, describe, expect, it, vi } from 'vitest';
import { addNote, deleteNote, repeatNote, setPitch } from '../lib/melody-edit';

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
const add = (midi: number) => (melody: Parameters<typeof addNote>[0], selected: number) => addNote(melody, selected, midi, SPOT, 4);

describe('your own melody', () => {
  it('starts empty and is only saved once it has a note', async () => {
    const store = await reload();
    expect(store.getState().song).toBeNull();
    store.getState().startSong(C_MAJOR, '3/4');
    expect(store.getState().savedSongs).toEqual([]);
    store.getState().editMelody(add(60));
    store.getState().editMelody(add(62));
    expect(store.getState().savedSongs.map((s) => [s.name, s.timeSignature])).toEqual([['My melody', '3/4']]);
  });

  it('is open again after a reload', async () => {
    const before = await reload();
    before.getState().startSong(C_MAJOR, '4/4');
    before.getState().editMelody(add(60));
    before.getState().editMelody(add(64));
    before.getState().setTempo(140);
    const after = await reload();
    expect(pitches(after)).toEqual([60, 64]);
    expect(after.getState().song?.tempo).toBe(140);
  });

  it('gives a second one another name', async () => {
    const store = await reload();
    for (let i = 0; i < 2; i++) {
      store.getState().startSong(C_MAJOR, '4/4');
      store.getState().editMelody(add(60));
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
    store.getState().editMelody(add(60));
    store.getState().editMelody(add(62));
    store.getState().editMelody((m, i) => setPitch(m, i, 65));
    store.getState().setTempo(150);
    store.getState().renameSong(store.getState().song!.id, 'Riff');
    store.getState().undo();
    expect(pitches(store)).toEqual([60, 62]);
    store.getState().undo();
    store.getState().undo();
    store.getState().undo();
    expect(pitches(store)).toEqual([]);
    expect([store.getState().song?.tempo, store.getState().song?.name]).toEqual([150, 'Riff']);
  });

  it('always leaves something selected', async () => {
    const store = await reload();
    store.getState().startSong(C_MAJOR, '4/4');
    store.getState().editMelody(add(60));
    store.getState().editMelody(add(62));
    store.getState().undo();
    expect(store.getState().selectedNoteId).toBe(store.getState().song?.melody[0].id);
    store.getState().editMelody(deleteNote);
    expect(store.getState().selectedNoteId).toBeNull();
    store.getState().undo();
    expect(store.getState().selectedNoteId).toBe(store.getState().song?.melody[0].id);
  });
});

describe('saved songs', () => {
  it('can be deleted, which closes it', async () => {
    const store = await reload();
    store.getState().startSong(C_MAJOR, '4/4');
    store.getState().editMelody(add(60));
    store.getState().deleteSong(store.getState().song!.id);
    expect([store.getState().song, store.getState().savedSongs]).toEqual([null, []]);
    expect((await reload()).getState().savedSongs).toEqual([]);
  });

  it('skips entries it cannot read and keeps the rest', async () => {
    const before = await reload();
    before.getState().startSong(C_MAJOR, '4/4');
    before.getState().editMelody(add(60));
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
    store.getState().editMelody(add(60));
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
    store.getState().editMelody(add(60));
    store.getState().editMelody(add(64));
    store.getState().setKey({ root: 'D', type: 'major' });
    store.getState().undo();
    expect([pitches(store), store.getState().song?.key.root]).toEqual([[62], 'D']);
  });
});
