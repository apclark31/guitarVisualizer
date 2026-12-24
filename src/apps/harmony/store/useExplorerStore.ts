/**
 * useExplorerStore - state for Harmony's Explorer view
 *
 * Holds the open song, what is selected, and what is playing. The neck and the
 * timeline both draw from here. Your own songs save themselves on every edit; the
 * first edit to an example makes a copy that is yours.
 */

import { create } from 'zustand';
import { FRET_COUNT } from '../../../shared/config/constants';
import { useSharedStore } from '../../../shared/store';
import type { GuitarStringState, KeyContext, StringIndex } from '../../../shared/types';
import { getVoicingsForChord } from '../../chords/lib/chord-data';
import type { ChordVoicing } from '../../chords/types';
import { getExampleById } from '../config/example-songs';
import { DEFAULT_NOTE_LENGTH, DEFAULT_TEMPO, MAX_TEMPO, MIN_TEMPO, UNDO_LIMIT } from '../config/constants';
import { changeKey, createId, insertNote } from '../lib/melody-edit';
import type { MelodyEdit } from '../lib/melody-edit';
import { getNoteSpots } from '../lib/song-timeline';
import { getUniqueName, loadSavedSongs, storeSavedSongs } from '../lib/saved-songs';
import type { ChordBlock, MelodyNote, NeckPosition, Song, TimeSignature } from '../types/song';

const EMPTY_GUITAR_STATE: GuitarStringState = {
  0: null, 1: null, 2: null, 3: null, 4: null, 5: null,
};

/** The empty space a new note goes into */
export interface MelodySlot {
  /** Index in the melody the next note will get */
  index: number;
  length: number;
}

/** A step to go back to, with what was selected then */
interface UndoStep {
  song: Song;
  selectedNoteId: string | null;
  slot: MelodySlot | null;
}

export interface ExplorerState {
  /** The open song, or null before anything has been started */
  song: Song | null;
  /** Either a note or the empty slot is selected while editing, never both */
  selectedNoteId: string | null;
  slot: MelodySlot | null;
  selectedChordId: string | null;
  isPlaying: boolean;

  /** Which half the neck and position nav follow */
  focus: 'melody' | 'chords';
  /** On phones the editor is a sheet, opened on request */
  isEditorOpen: boolean;
  /** A note tapped on the neck that isn't in the melody yet */
  candidate: (NeckPosition & { midi: number }) | null;
  /** Goes up each time a song opens, but not when an example becomes your copy */
  openCount: number;

  savedSongs: Song[];
  undoStack: UndoStep[];
  /** False when the browser refused to save */
  canSave: boolean;

  openExample: (exampleId: string) => void;
  startSong: (key: KeyContext, timeSignature?: TimeSignature) => void;
  openSaved: (songId: string) => void;
  /** Back to the empty start screen */
  closeSong: () => void;
  renameSong: (songId: string, name: string) => void;
  deleteSong: (songId: string) => void;
  editMelody: (edit: (melody: readonly MelodyNote[], selected: number) => MelodyEdit) => void;
  /** Put a note or rest in the slot, and move the slot past it */
  fillSlot: (note: Pick<MelodyNote, 'midi' | 'position'>) => void;
  /** Select the empty slot at this index. Its length follows the note before it */
  openSlot: (index: number) => void;
  setSlotLength: (length: number) => void;
  undo: () => void;
  setCandidate: (candidate: ExplorerState['candidate']) => void;
  setFocus: (focus: ExplorerState['focus']) => void;
  setEditorOpen: (isOpen: boolean) => void;
  /** Pass null for whichever half has nothing to select */
  select: (noteId: string | null, chordId: string | null) => void;
  setVoicingIndex: (chordId: string, voicingIndex: number) => void;
  setTempo: (tempo: number) => void;
  setTimeSignature: (timeSignature: TimeSignature) => void;
  /** Moves the song to the new key, or starts a new one when nothing is open */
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

/** What to select when a song opens: with chords, the start. Without, the place to go on writing */
function getOpenState(song: Song | null) {
  const isWriting = song !== null && song.chords.length === 0;
  return {
    song,
    selectedNoteId: isWriting ? null : song?.melody.find((note) => note.midi !== null)?.id ?? null,
    slot: isWriting ? getSlot(song.melody, song.melody.length) : null,
    selectedChordId: song?.chords[0]?.id ?? null,
    isPlaying: false,
    focus: song?.chords.length ? ('chords' as const) : ('melody' as const),
    isEditorOpen: false,
    candidate: null,
    undoStack: [],
  };
}

const isYours = (song: Song, savedSongs: readonly Song[]) => savedSongs.some((s) => s.id === song.id);

const saved = loadSavedSongs();

export const useExplorerStore = create<ExplorerState>((set, get) => {
  /** Update the open song, saving it when it is yours */
  const updateSong = (song: Song, extra: Partial<ExplorerState> = {}) => {
    const { savedSongs } = get();
    if (!isYours(song, savedSongs)) {
      set({ ...extra, song });
      return;
    }
    const songs = savedSongs.map((s) => (s.id === song.id ? song : s));
    set({ ...extra, song, savedSongs: songs, canSave: storeSavedSongs({ songs, lastOpenId: song.id }) });
  };

  const openSong = (song: Song | null) => {
    const { savedSongs, openCount } = get();
    set({ ...getOpenState(song), openCount: openCount + 1 });
    const lastOpenId = song && isYours(song, savedSongs) ? song.id : null;
    if (savedSongs.length) set({ canSave: storeSavedSongs({ songs: savedSongs, lastOpenId }) });
  };

  return {
    ...getOpenState(saved.songs.find((s) => s.id === saved.lastOpenId) ?? null),
    openCount: 0,
    savedSongs: saved.songs,
    canSave: true,

    openExample: (exampleId) => {
      const song = getExampleById(exampleId);
      if (song) openSong(song);
    },

    startSong: (key, timeSignature = '4/4') => {
      openSong({
        id: createId('song'), name: 'New melody', key, timeSignature, tempo: DEFAULT_TEMPO, melody: [], chords: [],
      });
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
      const { song, savedSongs, selectedNoteId, slot, undoStack } = get();
      if (!song) return;
      const { melody, selected } = edit(song.melody, song.melody.findIndex((n) => n.id === selectedNoteId));

      // The first edit makes it yours: a copy of an example, or a new melody worth saving
      let next: Song = { ...song, melody };
      if (!isYours(song, savedSongs)) {
        const isExample = getExampleById(song.id) !== null;
        const name = getUniqueName(isExample ? `${song.name}, my version` : 'My melody', savedSongs);
        const id = isExample ? createId('song') : song.id;
        next = { ...next, id, name };
        set({ savedSongs: [next, ...savedSongs] });
      }

      updateSong(next, {
        selectedNoteId: melody[selected]?.id ?? null,
        // Nothing left to select, so wait for a first note
        slot: melody.length ? null : getSlot(melody, 0),
        candidate: null,
        undoStack: [...undoStack, { song, selectedNoteId, slot }].slice(-UNDO_LIMIT),
      });
    },

    fillSlot: (note) => {
      const { slot, editMelody } = get();
      if (!slot) return;
      editMelody((melody) => insertNote(melody, slot.index, { ...note, length: slot.length }));
      set({ selectedNoteId: null, slot: { ...slot, index: slot.index + 1 } });
    },

    openSlot: (index) => {
      const { song } = get();
      if (song) set({ selectedNoteId: null, slot: getSlot(song.melody, index), candidate: null });
    },

    setSlotLength: (length) => {
      const { slot } = get();
      if (slot) set({ slot: { ...slot, length } });
    },

    undo: () => {
      const { undoStack, song } = get();
      const step = undoStack[undoStack.length - 1];
      if (!step || !song) return;
      // Name, tempo and voicings aren't part of undo, so keep the current ones
      updateSong({ ...song, melody: step.song.melody }, {
        undoStack: undoStack.slice(0, -1),
        selectedNoteId: step.selectedNoteId,
        slot: step.slot,
        candidate: null,
      });
    },

    setCandidate: (candidate) => set({ candidate }),
    setFocus: (focus) => set({ focus, candidate: null }),
    setEditorOpen: (isEditorOpen) => set({ isEditorOpen, candidate: null }),

    select: (selectedNoteId, selectedChordId) =>
      set({ selectedNoteId, selectedChordId, slot: null, candidate: null }),

    setVoicingIndex: (chordId, voicingIndex) => {
      const { song } = get();
      if (!song) return;
      updateSong({ ...song, chords: song.chords.map((c) => (c.id === chordId ? { ...c, voicingIndex } : c)) });
    },

    setTempo: (tempo) => {
      const { song } = get();
      if (song) updateSong({ ...song, tempo: Math.max(MIN_TEMPO, Math.min(MAX_TEMPO, tempo)) });
    },

    setTimeSignature: (timeSignature) => {
      const { song } = get();
      if (song) updateSong({ ...song, timeSignature });
    },

    setKey: (key) => {
      const { song, undoStack, startSong } = get();
      if (!song) {
        startSong(key);
        return;
      }
      const { tuning } = useSharedStore.getState();
      const isPlayable = (midi: number) => getNoteSpots(midi, tuning, FRET_COUNT).length > 0;
      // Earlier steps move too, so undo never jumps back to the old key
      updateSong(changeKey(song, key, isPlayable), {
        undoStack: undoStack.map((step) => ({ ...step, song: changeKey(step.song, key, isPlayable) })),
        candidate: null,
      });
    },

    setPlaying: (isPlaying) => set({ isPlaying }),
  };
});
