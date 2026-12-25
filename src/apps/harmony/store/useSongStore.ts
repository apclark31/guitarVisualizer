/**
 * useSongStore - the song open in Harmony
 *
 * A song has two lanes, melody and chords, and either can be empty. Holds the song, what is
 * selected in each lane, and which lanes are shown and heard. The neck and the timeline both
 * draw from here. Your own songs save themselves on every edit; the first edit to an example
 * or shared song makes a copy that is yours.
 */

import { create } from 'zustand';
import { FRET_COUNT } from '../../../shared/config/constants';
import { useSharedStore } from '../../../shared/store';
import type { GuitarStringState, KeyContext, StringIndex } from '../../../shared/types';
import { getVoicingsForChord } from '../../chords/lib/chord-data';
import type { ChordVoicing } from '../../chords/types';
import { DEFAULT_NOTE_LENGTH, DEFAULT_TEMPO, MAX_TEMPO, MIN_TEMPO, TEMPO_STEP_MS, UNDO_LIMIT } from '../config/constants';
import { getExampleById } from '../lib/build-song';
import { changeKey, createId, insertNote, pinNotes } from '../lib/melody-edit';
import type { MelodyEdit } from '../lib/melody-edit';
import { changeChord, closeGap, getChordsEnd, insertChord } from '../lib/chord-edit';
import type { ChordContent, ChordEdit } from '../lib/chord-edit';
import { getDefaultChordLength, getNoteSpots } from '../lib/song-timeline';
import { getUniqueName, loadSavedSongs, storeSavedSongs } from '../lib/saved-songs';
import type { ChordBlock, Lane, MelodyNote, NeckPosition, Song, TimeSignature } from '../types/song';

const EMPTY_GUITAR_STATE: GuitarStringState = {
  0: null, 1: null, 2: null, 3: null, 4: null, 5: null,
};

/** The empty space a new note goes into */
export interface MelodySlot {
  /** Index in the melody the next note will get */
  index: number;
  length: number;
}

/** The empty space a new chord goes into */
export interface ChordSlot {
  start: number;
  length: number;
}

export interface LaneState {
  /** Hidden until added */
  isAdded: boolean;
  isShown: boolean;
  isMuted: boolean;
}

/** In each lane either a block or the empty slot is selected, never both */
export interface Selection {
  focus: Lane;
  selectedNoteId: string | null;
  slot: MelodySlot | null;
  selectedChordId: string | null;
  chordSlot: ChordSlot | null;
}

/** A step to go back to, with what was selected then */
interface HistoryStep extends Selection {
  song: Song;
}

type EditStart = Pick<SongState, 'song' | 'isTemplate' | 'savedSongs' | 'undoStack' | 'redoStack' | keyof Selection>;

export interface SongState extends Selection {
  /** The open song, or null before anything has been started */
  song: Song | null;
  /** An example or shared song. The first edit makes a copy that is yours */
  isTemplate: boolean;
  lanes: Record<Lane, LaneState>;
  isPlaying: boolean;

  /** On phones the editor is a drawer, opened on request */
  isEditorOpen: boolean;
  /** Everything as it was when an edit in tab began, or null. The edit is one step to undo */
  editStart: EditStart | null;
  /** A note tapped on the neck that isn't in the melody yet */
  candidate: (NeckPosition & { midi: number }) | null;
  /** Goes up each time a song opens, but not when an example becomes your copy */
  openCount: number;

  savedSongs: Song[];
  undoStack: HistoryStep[];
  redoStack: HistoryStep[];
  /** When the tempo last changed, so one drag of the slider is one step */
  tempoChangedAt: number;
  /** False when the browser refused to save */
  canSave: boolean;

  /** In its own key, unless another is given */
  openExample: (exampleId: string, key?: KeyContext | null) => void;
  openShared: (song: Song) => void;
  startSong: (key: KeyContext, lane?: Lane, timeSignature?: TimeSignature) => void;
  openSaved: (songId: string) => void;
  /** Back to the empty start screen */
  closeSong: () => void;
  renameSong: (songId: string, name: string) => void;
  deleteSong: (songId: string) => void;

  editMelody: (edit: (melody: readonly MelodyNote[], selected: number) => MelodyEdit) => void;
  /** Put a note or rest in the slot, and move the slot past it. `places` are where the others stay */
  fillSlot: (note: Pick<MelodyNote, 'midi' | 'position'>, places?: ReadonlyMap<string, NeckPosition>) => void;
  beginEdit: () => void;
  /** Keep what changed since beginEdit, as one step to undo */
  saveEdit: () => void;
  /** Go back to how it was at beginEdit */
  cancelEdit: () => void;
  /** Select the empty slot at this index. Its length follows the note before it */
  openSlot: (index: number) => void;
  setSlotLength: (length: number) => void;

  /** `isPinned` is true under a melody, where chords keep their place */
  editChords: (edit: (chords: readonly ChordBlock[], selectedId: string, isPinned: boolean) => ChordEdit) => void;
  /** Put a chord in the slot, or leave a rest with null, and move the slot past it */
  fillChordSlot: (chord: ChordContent | null) => void;
  /** Put a chord in the slot and select it, so the next choice replaces it */
  placeChord: (chord: ChordContent) => void;
  /** Select an empty place for a chord. Without a time, after the last one */
  openChordSlot: (start?: number) => void;
  setChordSlotLength: (length: number) => void;
  /** Take the empty space at the slot out of the song */
  closeChordGap: () => void;

  undo: () => void;
  redo: () => void;
  setCandidate: (candidate: SongState['candidate']) => void;
  setFocus: (focus: Lane) => void;
  setEditorOpen: (isOpen: boolean) => void;
  /** Pass null for whichever lane has nothing to select */
  select: (noteId: string | null, chordId: string | null) => void;
  restoreSelection: (selection: Selection) => void;
  /** Add a lane, or show it again, and make it the one being edited */
  openLane: (lane: Lane) => void;
  toggleLaneShown: (lane: Lane) => void;
  toggleLaneMuted: (lane: Lane) => void;
  clearLane: (lane: Lane) => void;

  setVoicingIndex: (chordId: string, voicingIndex: number) => void;
  setTempo: (tempo: number) => void;
  setTimeSignature: (timeSignature: TimeSignature) => void;
  /** Moves the song to the new key */
  setKey: (key: KeyContext) => void;
  setPlaying: (isPlaying: boolean) => void;
}

/** Voicings for a chord in the current tuning */
export function getChordVoicings(chord: Pick<ChordBlock, 'root' | 'quality'>, tuning: readonly string[]): ChordVoicing[] {
  return getVoicingsForChord(chord.root, chord.quality, undefined, 'all', tuning);
}

/** Frets for a chord block in the given tuning, or an empty neck */
export function getChordFrets(chord: ChordBlock | null, tuning: readonly string[]): GuitarStringState {
  if (!chord) return EMPTY_GUITAR_STATE;
  const voicings = getChordVoicings(chord, tuning);
  const voicing = voicings[chord.voicingIndex] ?? voicings[0];
  if (!voicing) return EMPTY_GUITAR_STATE;
  return voicing.frets.reduce<GuitarStringState>(
    (state, fret, i) => ({ ...state, [i as StringIndex]: fret }),
    EMPTY_GUITAR_STATE
  );
}

function getSlot(melody: readonly MelodyNote[], index: number): MelodySlot {
  return { index, length: melody[index - 1]?.length ?? DEFAULT_NOTE_LENGTH };
}

/** The slot after the last chord, as long as that chord, or one beat */
function getEndChordSlot({ chords, timeSignature }: Song): ChordSlot {
  return { start: getChordsEnd(chords), length: chords.at(-1)?.length ?? getDefaultChordLength(timeSignature) };
}

const otherLane = (lane: Lane): Lane => (lane === 'melody' ? 'chords' : 'melody');

const getSelection = ({ focus, selectedNoteId, slot, selectedChordId, chordSlot }: Selection): Selection => ({
  focus, selectedNoteId, slot, selectedChordId, chordSlot,
});

/** What to select when a song opens: a finished one at the start, a melody or chords alone where writing goes on */
function getOpenState(song: Song | null, isTemplate = false, focus?: Lane) {
  const hasMelody = Boolean(song?.melody.length);
  const hasChords = Boolean(song?.chords.length);
  const isWriting = song !== null && !isTemplate && !(hasMelody && hasChords);
  const lane = (isAdded: boolean): LaneState => ({ isAdded, isShown: true, isMuted: false });
  const openFocus = focus ?? (hasChords || !hasMelody ? 'chords' : 'melody');
  return {
    song,
    isTemplate,
    lanes: {
      melody: lane(hasMelody || focus === 'melody'),
      chords: lane(hasChords || focus === 'chords'),
    },
    focus: openFocus,
    selectedNoteId: isWriting ? null : song?.melody.find((note) => note.midi !== null)?.id ?? null,
    slot: isWriting ? getSlot(song.melody, song.melody.length) : null,
    selectedChordId: isWriting ? null : song?.chords[0]?.id ?? null,
    chordSlot: isWriting ? getEndChordSlot(song) : null,
    isPlaying: false,
    isEditorOpen: false,
    candidate: null,
    editStart: null,
    undoStack: [],
    redoStack: [],
    tempoChangedAt: 0,
  };
}

const isYours = (song: Song, savedSongs: readonly Song[]) => savedSongs.some((s) => s.id === song.id);

const saved = loadSavedSongs();

export const useSongStore = create<SongState>((set, get) => {
  /** Update the open song, saving it when it is yours */
  const updateSong = (song: Song, extra: Partial<SongState> = {}) => {
    const { savedSongs } = get();
    if (!isYours(song, savedSongs)) {
      set({ ...extra, song });
      return;
    }
    const songs = savedSongs.map((s) => (s.id === song.id ? song : s));
    set({ ...extra, song, savedSongs: songs, canSave: storeSavedSongs({ songs, lastOpenId: song.id }) });
  };

  /** The state to go back to, kept before a change. Anything undone can no longer be redone */
  const remember = (song: Song): Partial<SongState> => ({
    undoStack: [...get().undoStack, { song, ...getSelection(get()) }].slice(-UNDO_LIMIT),
    redoStack: [],
    tempoChangedAt: 0,
  });

  /** Change the notes or chords. The first time makes the song yours, so it is worth saving */
  const editContent = (changes: Partial<Pick<Song, 'melody' | 'chords'>>, extra: Partial<SongState>) => {
    const { song, savedSongs, isTemplate } = get();
    if (!song) return;
    const history = remember(song);
    let next: Song = { ...song, ...changes };
    if (!isYours(song, savedSongs)) {
      const ownName = song.melody.length || changes.melody?.length ? 'My melody' : 'My progression';
      const name = getUniqueName(isTemplate ? `${song.name}, my version` : ownName, savedSongs);
      next = { ...next, id: isTemplate ? createId('song') : song.id, name };
      set({ savedSongs: [next, ...savedSongs], isTemplate: false });
    }
    updateSong(next, { ...history, candidate: null, ...extra });
  };

  const openSong = (song: Song | null, isTemplate = false, focus?: Lane) => {
    const { savedSongs, openCount } = get();
    set({ ...getOpenState(song, isTemplate, focus), openCount: openCount + 1 });
    const lastOpenId = song && isYours(song, savedSongs) ? song.id : null;
    if (savedSongs.length) set({ canSave: storeSavedSongs({ songs: savedSongs, lastOpenId }) });
  };

  /** Take a step off one stack, and put where we are now on the other */
  const travel = (from: 'undoStack' | 'redoStack', to: 'undoStack' | 'redoStack') => {
    const state = get();
    const step = state[from].at(-1);
    if (!step || !state.song) return;
    const { song: past, ...selection } = step;
    const { key, tempo, timeSignature, melody, chords } = past;
    const { lanes } = state;
    updateSong({ ...state.song, key, tempo, timeSignature, melody, chords }, {
      ...selection,
      [from]: state[from].slice(0, -1),
      [to]: [...state[to], { song: state.song, ...getSelection(state) }],
      // Show what changed, and bring back a lane that was cleared
      lanes: {
        melody: { ...lanes.melody, isAdded: melody.length > 0 || selection.focus === 'melody' },
        chords: { ...lanes.chords, isAdded: chords.length > 0 || selection.focus === 'chords' },
        [selection.focus]: { ...lanes[selection.focus], isAdded: true, isShown: true },
      },
      candidate: null,
      tempoChangedAt: 0,
    });
  };

  const isPinned = (song: Song) => song.melody.some((note) => note.midi !== null);

  return {
    ...getOpenState(saved.songs.find((s) => s.id === saved.lastOpenId) ?? null),
    openCount: 0,
    savedSongs: saved.songs,
    canSave: true,

    openExample: (exampleId, key) => {
      const song = getExampleById(exampleId, key);
      if (song) openSong(song, true);
    },

    openShared: (song) => openSong(song, true, song.chords.length || song.melody.length ? undefined : 'chords'),

    startSong: (key, lane = 'melody', timeSignature = '4/4') => {
      openSong({
        id: createId('song'), name: 'New song', key, timeSignature, tempo: DEFAULT_TEMPO, melody: [], chords: [],
      }, false, lane);
      set({ isEditorOpen: true });
    },

    openSaved: (songId) => {
      const song = get().savedSongs.find((s) => s.id === songId);
      if (song) openSong(song);
    },

    closeSong: () => openSong(null),

    renameSong: (songId, name) => {
      const trimmed = name.trim();
      if (!trimmed) return;
      const { savedSongs, song } = get();
      const songs = savedSongs.map((s) => (s.id === songId ? { ...s, name: trimmed } : s));
      set({
        savedSongs: songs,
        song: song?.id === songId ? { ...song, name: trimmed } : song,
        canSave: storeSavedSongs({ songs, lastOpenId: song?.id ?? null }),
      });
    },

    deleteSong: (songId) => {
      const { savedSongs, song } = get();
      const songs = savedSongs.filter((s) => s.id !== songId);
      set({ savedSongs: songs, canSave: storeSavedSongs({ songs, lastOpenId: song?.id ?? null }) });
      if (song?.id === songId) openSong(null);
    },

    editMelody: (edit) => {
      const { song, selectedNoteId } = get();
      if (!song) return;
      const { melody, selected, slotLength } = edit(song.melody, song.melody.findIndex((n) => n.id === selectedNoteId));
      editContent({ melody }, {
        selectedNoteId: melody[selected]?.id ?? null,
        slot: melody[selected] ? null : { ...getSlot(melody, melody.length), ...(slotLength ? { length: slotLength } : {}) },
      });
    },

    fillSlot: (note, places) => {
      const { slot, editMelody } = get();
      if (!slot) return;
      editMelody((melody) => insertNote(places ? pinNotes(melody, places) : melody, slot.index, { ...note, length: slot.length }));
      set({ selectedNoteId: null, slot: { ...slot, index: slot.index + 1 } });
    },

    beginEdit: () => {
      const state = get();
      if (!state.song || state.editStart) return;
      const { song, isTemplate, savedSongs, undoStack, redoStack } = state;
      set({ editStart: { song, isTemplate, savedSongs, undoStack, redoStack, ...getSelection(state) } });
    },

    saveEdit: () => {
      const { editStart, song } = get();
      if (!editStart) return;
      const isChanged = editStart.song?.melody !== song?.melody || editStart.song?.chords !== song?.chords;
      set({
        editStart: null,
        ...(isChanged && editStart.song ? {
          undoStack: [...editStart.undoStack, { song: editStart.song, ...getSelection(editStart) }].slice(-UNDO_LIMIT),
          redoStack: [],
        } : {}),
      });
    },

    cancelEdit: () => {
      const { editStart } = get();
      if (!editStart) return;
      const { song, savedSongs } = editStart;
      const lastOpenId = song && isYours(song, savedSongs) ? song.id : null;
      set({ ...editStart, editStart: null, candidate: null, canSave: storeSavedSongs({ songs: savedSongs, lastOpenId }) });
    },

    openSlot: (index) => {
      const { song } = get();
      if (song) set({ selectedNoteId: null, slot: getSlot(song.melody, index), candidate: null });
    },

    setSlotLength: (length) => {
      const { slot } = get();
      if (slot) set({ slot: { ...slot, length } });
    },

    editChords: (edit) => {
      const { song, selectedChordId } = get();
      const selected = song?.chords.find((c) => c.id === selectedChordId);
      if (!song || !selected) return;
      const { chords, selectedId } = edit(song.chords, selected.id, isPinned(song));
      editContent({ chords }, {
        selectedChordId: selectedId,
        // A chord that became a rest leaves its place selected
        chordSlot: selectedId ? null : { start: selected.start, length: selected.length },
      });
    },

    fillChordSlot: (chord) => {
      const { song, chordSlot } = get();
      if (!song || !chordSlot) return;
      const next = { ...chordSlot, start: chordSlot.start + chordSlot.length };
      if (!chord) {
        set({ chordSlot: next });
        return;
      }
      const { chords, selectedId } = insertChord(song.chords, { ...chord, ...chordSlot }, isPinned(song));
      // A gap that is now exactly full stays selected. Moving on would push the next chord aside
      const isFull = song.chords.some((c) => c.start === next.start);
      editContent({ chords }, isFull ? { selectedChordId: selectedId, chordSlot: null } : { selectedChordId: null, chordSlot: next });
    },

    placeChord: (chord) => {
      const { chordSlot, fillChordSlot } = get();
      if (!chordSlot) return;
      fillChordSlot(chord);
      const placed = get().song?.chords.find((c) => c.start === chordSlot.start);
      if (placed) set({ selectedChordId: placed.id, chordSlot: null });
    },

    openChordSlot: (start) => {
      const { song } = get();
      if (!song) return;
      const end = getEndChordSlot(song);
      set({ selectedChordId: null, chordSlot: { ...end, start: start ?? end.start } });
    },

    setChordSlotLength: (length) => {
      const { chordSlot } = get();
      if (chordSlot) set({ chordSlot: { ...chordSlot, length } });
    },

    closeChordGap: () => {
      const { song, chordSlot } = get();
      if (!song || !chordSlot) return;
      const chords = closeGap(song.chords, chordSlot.start, chordSlot.length);
      // Select the chord that moved into its place, so the change shows
      const moved = chords.find((c) => c.start === chordSlot.start);
      editContent({ chords }, moved ? { selectedChordId: moved.id, chordSlot: null } : {});
    },

    undo: () => travel('undoStack', 'redoStack'),
    redo: () => travel('redoStack', 'undoStack'),

    setCandidate: (candidate) => set({ candidate }),
    setFocus: (focus) => set({ focus, candidate: null }),
    setEditorOpen: (isEditorOpen) => set({ isEditorOpen, candidate: null }),

    select: (selectedNoteId, selectedChordId) =>
      set({ selectedNoteId, selectedChordId, slot: null, chordSlot: null, candidate: null }),

    restoreSelection: (selection) => set({ ...getSelection(selection), candidate: null }),

    openLane: (lane) => {
      const { song, lanes, slot, selectedNoteId, chordSlot, selectedChordId } = get();
      if (!song) return;
      set({ lanes: { ...lanes, [lane]: { ...lanes[lane], isAdded: true, isShown: true } }, focus: lane, candidate: null });
      if (lane === 'melody' && !slot && !selectedNoteId) get().openSlot(song.melody.length);
      if (lane === 'chords' && !chordSlot && !selectedChordId) get().openChordSlot();
    },

    toggleLaneShown: (lane) => {
      const { lanes, focus } = get();
      const other = otherLane(lane);
      const isShown = !lanes[lane].isShown;
      // One lane always stays in view
      if (!isShown && !(lanes[other].isAdded && lanes[other].isShown)) return;
      set({ lanes: { ...lanes, [lane]: { ...lanes[lane], isShown } } });
      if (!isShown && focus === lane) get().openLane(other);
    },

    toggleLaneMuted: (lane) => {
      const { lanes } = get();
      set({ lanes: { ...lanes, [lane]: { ...lanes[lane], isMuted: !lanes[lane].isMuted } } });
    },

    clearLane: (lane) => {
      const { song, lanes } = get();
      if (!song) return;
      const other = otherLane(lane);
      if (song[lane].length) {
        editContent({ [lane]: [] }, lane === 'melody'
          ? { selectedNoteId: null, slot: getSlot([], 0) }
          : { selectedChordId: null, chordSlot: { start: 0, length: getDefaultChordLength(song.timeSignature) } });
      }
      if (!lanes[other].isAdded) return;
      set({ lanes: { ...lanes, [lane]: { ...lanes[lane], isAdded: false } } });
      get().openLane(other);
    },

    setVoicingIndex: (chordId, voicingIndex) => {
      const { song } = get();
      const chord = song?.chords.find((c) => c.id === chordId);
      if (!song || !chord) return;
      updateSong({ ...song, chords: changeChord(song.chords, chordId, { ...chord, voicingIndex }).chords }, remember(song));
    },

    setTempo: (value) => {
      const { song, tempoChangedAt } = get();
      if (!song) return;
      const tempo = Math.max(MIN_TEMPO, Math.min(MAX_TEMPO, value));
      const now = Date.now();
      const history = now - tempoChangedAt < TEMPO_STEP_MS ? {} : remember(song);
      updateSong({ ...song, tempo }, { ...history, tempoChangedAt: now });
    },

    setTimeSignature: (timeSignature) => {
      const { song } = get();
      if (song) updateSong({ ...song, timeSignature }, remember(song));
    },

    setKey: (key) => {
      const { song } = get();
      if (!song) return;
      const { tuning } = useSharedStore.getState();
      const isPlayable = (midi: number) => getNoteSpots(midi, tuning, FRET_COUNT).length > 0;
      updateSong(changeKey(song, key, isPlayable), { ...remember(song), candidate: null });
    },

    setPlaying: (isPlaying) => set({ isPlaying }),
  };
});
