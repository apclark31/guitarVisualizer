/**
 * useExplorerStore - state for Harmony's Explorer view
 *
 * Holds the open song, what is selected, and what is playing. The neck and the
 * timeline both draw from here.
 */

import { create } from 'zustand';
import type { GuitarStringState, StringIndex } from '../../../shared/types';
import { getVoicingsForChord } from '../../chords/lib/chord-data';
import type { ChordVoicing } from '../../chords/types';
import { getExampleById } from '../config/example-songs';
import { MAX_TEMPO, MIN_TEMPO } from '../config/constants';
import type { ChordBlock, HarmonyView, Song } from '../types/song';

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

  setView: (view: HarmonyView) => void;
  openExample: (exampleId: string) => void;
  /** Pass null for whichever half has nothing to select */
  select: (noteId: string | null, chordId: string | null) => void;
  setVoicingIndex: (chordId: string, voicingIndex: number) => void;
  setTempo: (tempo: number) => void;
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

export const useExplorerStore = create<ExplorerState>((set) => ({
  view: 'progression',
  song: null,
  selectedNoteId: null,
  selectedChordId: null,
  isPlaying: false,

  setView: (view) => set({ view, isPlaying: false }),

  openExample: (exampleId) => {
    const song = getExampleById(exampleId);
    if (!song) return;
    set({
      song,
      selectedNoteId: song.melody.find((note) => note.midi !== null)?.id ?? null,
      selectedChordId: song.chords[0]?.id ?? null,
      isPlaying: false,
    });
  },

  select: (selectedNoteId, selectedChordId) => set({ selectedNoteId, selectedChordId }),

  setVoicingIndex: (chordId, voicingIndex) =>
    set(({ song }) =>
      song
        ? { song: { ...song, chords: song.chords.map((c) => (c.id === chordId ? { ...c, voicingIndex } : c)) } }
        : {}
    ),

  setTempo: (tempo) =>
    set(({ song }) =>
      song ? { song: { ...song, tempo: Math.max(MIN_TEMPO, Math.min(MAX_TEMPO, tempo)) } } : {}
    ),

  setPlaying: (isPlaying) => set({ isPlaying }),
}));
