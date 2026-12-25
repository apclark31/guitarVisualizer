import { beforeEach, describe, expect, it, vi } from 'vitest';
import { restChord, setChordLength } from '../lib/chord-edit';
import { deleteNote, repeatNote, setPitch } from '../lib/melody-edit';

const SPOT = { stringIndex: 4, fret: 1 } as const;
const C_MAJOR = { root: 'C', type: 'major' } as const;
let storage: Map<string, string>;

/** Load a fresh copy of the store, as a page reload would */
async function reload() {
  vi.resetModules();
  return (await import('./useSongStore')).useSongStore;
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
    store.getState().startSong(C_MAJOR, 'melody', '3/4');
    expect(store.getState().savedSongs).toEqual([]);
    store.getState().fillSlot({ midi: 60, position: SPOT });
    store.getState().fillSlot({ midi: 62, position: SPOT });
    expect(store.getState().savedSongs.map((s) => [s.name, s.timeSignature])).toEqual([['My melody', '3/4']]);
  });

  it('is open again after a reload', async () => {
    const before = await reload();
    before.getState().startSong(C_MAJOR, 'melody', '4/4');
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
      store.getState().startSong(C_MAJOR, 'melody', '4/4');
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
  it('goes back one change at a time, and forward again', async () => {
    const store = await reload();
    store.getState().startSong(C_MAJOR);
    [60, 62].forEach((midi) => store.getState().fillSlot({ midi }));
    store.getState().setTempo(120);
    store.getState().setTempo(150); // Same drag of the slider
    store.getState().setKey({ root: 'D', type: 'major' });
    store.getState().renameSong(store.getState().song!.id, 'Riff');
    const now = () => [pitches(store), store.getState().song?.tempo, store.getState().song?.key.root];
    store.getState().undo();
    expect(now()).toEqual([[60, 62], 150, 'C']);
    store.getState().undo();
    expect(now()).toEqual([[60, 62], 100, 'C']);
    store.getState().undo();
    expect(now()).toEqual([[60], 100, 'C']);
    for (let i = 0; i < 5; i++) store.getState().redo();
    expect([...now(), store.getState().song?.name]).toEqual([[62, 64], 150, 'D', 'Riff']);
  });

  it('takes back positions one at a time', async () => {
    const store = await reload();
    store.getState().openExample('blue-hour');
    const chord = () => store.getState().song!.chords[0];
    [1, 2, 3].forEach((index) => store.getState().setVoicingIndex(chord().id, index));
    store.getState().undo();
    expect(chord().voicingIndex).toBe(2);
    store.getState().undo();
    expect(chord().voicingIndex).toBe(1);
  });

  it('cannot redo after a new change', async () => {
    const store = await reload();
    store.getState().startSong(C_MAJOR);
    store.getState().fillSlot({ midi: 60 });
    store.getState().undo();
    store.getState().fillSlot({ midi: 64 });
    store.getState().redo();
    expect(pitches(store)).toEqual([64]);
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
    store.getState().startSong(C_MAJOR, 'melody', '4/4');
    store.getState().fillSlot({ midi: 60, position: SPOT });
    store.getState().deleteSong(store.getState().song!.id);
    expect([store.getState().song, store.getState().savedSongs]).toEqual([null, []]);
    expect((await reload()).getState().savedSongs).toEqual([]);
  });

  it('skips entries it cannot read and keeps the rest', async () => {
    const before = await reload();
    before.getState().startSong(C_MAJOR, 'melody', '4/4');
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
    store.getState().startSong(C_MAJOR, 'melody', '4/4');
    store.getState().fillSlot({ midi: 60, position: SPOT });
    expect([pitches(store), store.getState().canSave]).toEqual([[60], false]);
  });
});

describe('chords', () => {
  const D_MINOR = { root: 'D', quality: 'Minor', voicingIndex: 0 };
  const G_MAJOR = { root: 'G', quality: 'Major', voicingIndex: 0 };
  const chords = (store: Awaited<ReturnType<typeof reload>>) =>
    store.getState().song?.chords.map((c) => [c.root, c.start, c.length]);

  it('last one beat, one after the other, and are saved', async () => {
    const store = await reload();
    store.getState().startSong(C_MAJOR, 'chords');
    [D_MINOR, G_MAJOR].forEach(store.getState().fillChordSlot);
    expect(chords(store)).toEqual([['D', 0, 4], ['G', 4, 4]]);
    expect(store.getState().chordSlot).toEqual({ start: 8, length: 4 });
    expect(store.getState().savedSongs.map((s) => s.name)).toEqual(['My progression']);
  });

  it('last a dotted quarter in 6/8', async () => {
    const store = await reload();
    store.getState().startSong(C_MAJOR, 'chords', '6/8');
    store.getState().fillChordSlot(D_MINOR);
    expect(chords(store)).toEqual([['D', 0, 6]]);
  });

  it('can leave a rest, before a chord or in place of one', async () => {
    const store = await reload();
    store.getState().startSong(C_MAJOR, 'chords');
    [null, D_MINOR, G_MAJOR].forEach(store.getState().fillChordSlot);
    expect(chords(store)).toEqual([['D', 4, 4], ['G', 8, 4]]);
    store.getState().select(null, store.getState().song!.chords[0].id);
    store.getState().editChords(restChord);
    expect([chords(store), store.getState().chordSlot]).toEqual([[['G', 8, 4]], { start: 4, length: 4 }]);
  });

  it('leave their space when deleted, and can be filled without moving anything', async () => {
    const store = await reload();
    store.getState().startSong(C_MAJOR, 'chords');
    [D_MINOR, G_MAJOR, D_MINOR].forEach(store.getState().fillChordSlot);
    store.getState().select(null, store.getState().song!.chords[1].id);
    store.getState().editChords(restChord);
    expect(chords(store)).toEqual([['D', 0, 4], ['D', 8, 4]]);
    store.getState().fillChordSlot(G_MAJOR);
    expect(chords(store)).toEqual([['D', 0, 4], ['G', 4, 4], ['D', 8, 4]]);
    expect([store.getState().chordSlot, store.getState().selectedChordId]).toEqual([null, store.getState().song!.chords[1].id]);
    store.getState().editChords(restChord);
    store.getState().closeChordGap();
    expect([chords(store), store.getState().chordSlot]).toEqual([[['D', 0, 4], ['D', 4, 4]], null]);
  });

  it('move along when one gets longer, until there is a melody', async () => {
    const store = await reload();
    store.getState().startSong(C_MAJOR, 'chords');
    [D_MINOR, G_MAJOR].forEach(store.getState().fillChordSlot);
    const longer = (length: number) => {
      store.getState().select(null, store.getState().song!.chords[0].id);
      store.getState().editChords((c, id, isPinned) => setChordLength(c, id, length, isPinned));
    };
    longer(6);
    expect(chords(store)).toEqual([['D', 0, 6], ['G', 6, 4]]);
    store.getState().openLane('melody');
    store.getState().fillSlot({ midi: 60 });
    longer(8);
    expect(chords(store)).toEqual([['D', 0, 8], ['G', 8, 2]]);
  });

  it('come from a progression in the key you are in, which becomes yours on the first edit', async () => {
    const store = await reload();
    store.getState().openExample('pop-i-v-vi-iv', { root: 'G', type: 'major' });
    expect(chords(store)?.slice(0, 4)).toEqual([['G', 0, 16], ['D', 16, 16], ['E', 32, 16], ['C', 48, 16]]);
    expect(store.getState().savedSongs).toEqual([]);
    store.getState().editChords(restChord);
    expect(store.getState().savedSongs.map((s) => s.name)).toEqual(['Pop, my version']);
  });

  it('stay selected when chosen in the Library, so the next choice replaces them', async () => {
    const store = await reload();
    store.getState().startSong(C_MAJOR, 'chords');
    store.getState().placeChord({ root: 'C', quality: 'Major', voicingIndex: 0 });
    expect([store.getState().selectedChordId, store.getState().chordSlot]).toEqual([store.getState().song!.chords[0].id, null]);
  });
});

describe('lanes', () => {
  const added = (store: Awaited<ReturnType<typeof reload>>) =>
    [store.getState().lanes.melody.isAdded, store.getState().lanes.chords.isAdded];

  it('are hidden until added', async () => {
    const store = await reload();
    store.getState().startSong(C_MAJOR, 'chords');
    expect(added(store)).toEqual([false, true]);
    store.getState().openLane('melody');
    expect([added(store), store.getState().focus, store.getState().slot?.index]).toEqual([[true, true], 'melody', 0]);
  });

  it('hide and mute separately, and one always stays in view', async () => {
    const store = await reload();
    store.getState().openExample('blue-hour');
    store.getState().setFocus('melody');
    store.getState().toggleLaneShown('melody');
    expect(store.getState().lanes.melody).toEqual({ isAdded: true, isShown: false, isMuted: false });
    expect(store.getState().focus).toBe('chords');
    store.getState().toggleLaneShown('chords');
    expect(store.getState().lanes.chords.isShown).toBe(true);
    store.getState().toggleLaneMuted('chords');
    expect(store.getState().lanes.chords).toEqual({ isAdded: true, isShown: true, isMuted: true });
  });

  it('go away when cleared, and undo brings them back', async () => {
    const store = await reload();
    store.getState().openExample('blue-hour');
    const count = store.getState().song!.chords.length;
    store.getState().clearLane('chords');
    expect([added(store), store.getState().focus]).toEqual([[true, false], 'melody']);
    store.getState().undo();
    expect([added(store), store.getState().song!.chords.length]).toEqual([[true, true], count]);
  });
});

describe('an edit in tab', () => {
  const start = async () => {
    const store = await reload();
    store.getState().startSong(C_MAJOR, 'melody');
    for (const midi of [60, 62, 64]) store.getState().fillSlot({ midi, position: SPOT });
    store.getState().select(store.getState().song!.melody[1].id, null);
    store.getState().beginEdit();
    return store;
  };
  const move = (store: Awaited<ReturnType<typeof reload>>, midi: number) => store.getState().editMelody((notes, i) => setPitch(notes, i, midi));

  it('is one step to undo, however much it moved', async () => {
    const store = await start();
    for (const midi of [65, 67, 69]) move(store, midi);
    store.getState().saveEdit();
    expect(pitches(store)).toEqual([60, 69, 64]);
    store.getState().undo();
    expect(pitches(store)).toEqual([60, 62, 64]);
    store.getState().redo();
    expect(pitches(store)).toEqual([60, 69, 64]);
  });

  it('can be called off, also in what is saved', async () => {
    const store = await start();
    const steps = store.getState().undoStack.length;
    move(store, 71);
    store.getState().cancelEdit();
    expect([pitches(store), store.getState().undoStack.length, store.getState().editStart]).toEqual([[60, 62, 64], steps, null]);
    expect(pitches(await reload())).toEqual([60, 62, 64]);
  });

  it('leaves no copy of an example behind when it is called off', async () => {
    const store = await reload();
    store.getState().openExample('blue-hour');
    store.getState().beginEdit();
    move(store, 71);
    expect(store.getState().savedSongs).toHaveLength(1);
    store.getState().cancelEdit();
    expect([store.getState().savedSongs, store.getState().isTemplate, store.getState().song?.id]).toEqual([[], true, 'blue-hour']);
  });

  it('adds no step when nothing changed', async () => {
    const store = await start();
    const steps = store.getState().undoStack.length;
    store.getState().saveEdit();
    expect(store.getState().undoStack).toHaveLength(steps);
  });

  it('keeps the other notes where they are played', async () => {
    const store = await reload();
    store.getState().startSong(C_MAJOR, 'melody');
    store.getState().fillSlot({ midi: 60 });
    const [first] = store.getState().song!.melody;
    store.getState().fillSlot({ midi: 72, position: SPOT }, new Map([[first.id, { stringIndex: 2, fret: 10 }]]));
    expect(store.getState().song!.melody[0].position).toEqual({ stringIndex: 2, fret: 10 });
  });
});
