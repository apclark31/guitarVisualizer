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
import { DEFAULT_TEMPO, MAX_TEMPO, MIN_TEMPO, UNDO_LIMIT } from '../config/constants';
import { changeKey, createId } from '../lib/melody-edit';
import type { MelodyEdit } from '../lib/melody-edit';
import { getNoteSpots } from '../lib/song-timeline';
import { getUniqueName, loadSavedSongs, storeSavedSongs } from '../lib/saved-songs';
import type { ChordBlock, HarmonyView, MelodyNote, NeckPosition, Song, TimeSignature } from '../types/song';

const EMPTY_GUITAR_STATE: GuitarStringState = {
  0: null, 1: null, 2: null, 3: null, 4: null, 5: null,
};

export interface ExplorerState {
  view: HarmonyView;
  /** The open song, or null before anything has been started */
  song: Song | null;
  selectedNoteId: string | null;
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
  undoStack: Song[];
  /** False when the browser refused to save */
  canSave: boolean;

  setView: (view: HarmonyView) => void;
  openExample: (exampleId: string) => void;
  startSong: (key: KeyContext, timeSignature?: TimeSignature) => void;
  openSaved: (songId: string) => void;
  /** Back to the empty start screen */
  closeSong: () => void;
  renameSong: (songId: string, name: string) => void;
  deleteSong: (songId: string) => void;
  editMelody: (edit: (melody: readonly MelodyNote[], selected: number) => MelodyEdit) => void;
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

/** What to select when a song opens */
function getOpenState(song: Song | null) {
  return {
    song,
    selectedNoteId: song?.melody.find((note) => note.midi !== null)?.id ?? null,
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
    view: 'progression',
    ...getOpenState(saved.songs.find((s) => s.id === saved.lastOpenId) ?? null),
    openCount: 0,
    savedSongs: saved.songs,
    canSave: true,

    setView: (view) => set({ view, isPlaying: false, isEditorOpen: false }),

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
        undoStack: get().undoStack.map((s) => (s.id === songId ? { ...s, name: trimmed } : s)),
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
      const { song, savedSongs, selectedNoteId, undoStack } = get();
      if (!song) return;
      const { melody, selected } = edit(song.melody, song.melody.findIndex((n) => n.id === selectedNoteId));

      // The first edit makes it yours: a copy of an example, or a new melody worth saving
      let next: Song = { ...song, melody };
      let previous = song;
      if (!isYours(song, savedSongs)) {
        const isExample = getExampleById(song.id) !== null;
        const name = getUniqueName(isExample ? `${song.name}, my version` : 'My melody', savedSongs);
        const id = isExample ? createId('song') : song.id;
        next = { ...next, id, name };
        previous = { ...song, id, name };
        set({ savedSongs: [next, ...savedSongs] });
      }

      updateSong(next, {
        selectedNoteId: melody[selected]?.id ?? null,
        candidate: null,
        undoStack: [...undoStack, previous].slice(-UNDO_LIMIT),
      });
    },

    undo: () => {
      const { undoStack, song, selectedNoteId } = get();
      const previous = undoStack[undoStack.length - 1];
      if (!previous || !song) return;
      const index = song.melody.findIndex((n) => n.id === selectedNoteId);
      const selected =
        previous.melody.find((n) => n.id === selectedNoteId) ?? previous.melody[Math.min(index, previous.melody.length) - 1] ?? previous.melody[0];
      // Tempo and voicings aren't part of undo, so keep the current ones
      updateSong({ ...song, melody: previous.melody }, {
        undoStack: undoStack.slice(0, -1),
        selectedNoteId: selected?.id ?? null,
        candidate: null,
      });
    },

    setCandidate: (candidate) => set({ candidate }),
    setFocus: (focus) => set({ focus, candidate: null }),
    setEditorOpen: (isEditorOpen) => set({ isEditorOpen, candidate: null }),

    select: (selectedNoteId, selectedChordId) => set({ selectedNoteId, selectedChordId, candidate: null }),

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
        undoStack: undoStack.map((s) => changeKey(s, key, isPlayable)),
        candidate: null,
      });
    },

    setPlaying: (isPlaying) => set({ isPlaying }),
  };
});
