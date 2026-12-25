// Harmony mode types

import type { ChordVoicing } from '../../chords/types';
import type { GuitarStringState, DisplayMode } from '../../../shared/types';
import type { ChordBlock } from './song';
import type { ScaleType } from '../../scales/store/useScaleStore';

/** How the key's scale is shown behind the current chord */
export interface ScaleOverlaySettings {
  isOn: boolean;
  /** Chosen scale, or null for the key's own major or minor scale */
  scaleType: ScaleType | null;
  /** Only frets around the chord, or everything */
  range: 'chord' | 'neck';
  /** Outline the chord's own notes where they appear elsewhere */
  showRings: boolean;
}

/** A single chord in the progression: a song's chord block, plus its place in the key */
export interface ProgressionChord extends ChordBlock {
  /** Roman numeral label (e.g., "I", "ii", "V7") */
  numeral: string;
  /** Scale degree (1-7), or 0 for a chord outside the key */
  degree: number;
}

/** Preset progression definition */
export interface Preset {
  id: string;
  name: string;
  /** Scale degrees (1-7) */
  degrees: number[];
  /** Optional description */
  description?: string;
}

/** Harmony store state */
export interface HarmonyState {
  // Progression
  progression: ProgressionChord[];
  selectedChordId: string | null;
  activePresetId: string | null;

  // Voicings for selected chord (lazy-fetched)
  availableVoicings: ChordVoicing[];

  // Playback
  tempo: number;
  isPlaying: boolean;
  playingChordId: string | null;

  // Display
  guitarStringState: GuitarStringState;
  displayMode: DisplayMode;
  scaleOverlay: ScaleOverlaySettings;

  // Actions
  addChord: (degree: number) => void;
  addCustomChord: (root: string, quality: string) => void;
  removeChord: (id: string) => void;
  clearProgression: () => void;
  selectChord: (id: string | null) => void;
  setVoicingIndex: (chordId: string, index: number) => void;
  setTempo: (bpm: number) => void;
  setDisplayMode: (mode: DisplayMode) => void;
  setScaleOverlay: (settings: Partial<ScaleOverlaySettings>) => void;
  loadPreset: (presetId: string) => void;
  setPlaying: (playing: boolean) => void;
  setPlayingChordId: (id: string | null) => void;
  restoreFromUrl: (params: {
    degrees: number[];
    tempo?: number;
  }) => void;
}
