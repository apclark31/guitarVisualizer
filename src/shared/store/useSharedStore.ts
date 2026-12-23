import { create } from 'zustand';
import type { PlaybackMode, Instrument, KeyContext, Handedness, NeckView } from '../types';
import { STANDARD_TUNING } from '../config/constants';

const HANDEDNESS_STORAGE_KEY = 'fret-atlas-handedness';

function getInitialHandedness(): Handedness {
  try {
    return localStorage.getItem(HANDEDNESS_STORAGE_KEY) === 'left' ? 'left' : 'right';
  } catch {
    // localStorage not available
    return 'right';
  }
}

const NECK_VIEW_STORAGE_KEY = 'fret-atlas-neck-view';

function getInitialNeckView(): NeckView | null {
  try {
    const stored = localStorage.getItem(NECK_VIEW_STORAGE_KEY);
    return stored === 'fit' || stored === 'scroll' ? stored : null;
  } catch {
    // localStorage not available
    return null;
  }
}

/** Shared state used across Fret Atlas apps */
export interface SharedState {
  // Tuning State
  tuning: string[];
  tuningName: string;

  // Audio State
  isAudioLoaded: boolean;
  volume: number;
  playbackMode: PlaybackMode;
  currentInstrument: Instrument;

  // Key Context (shared across modes)
  keyContext: KeyContext | null;

  // Fretboard orientation (display only, persisted to localStorage)
  handedness: Handedness;
  toggleHandedness: () => void;

  // Neck size (persisted). null until chosen: fits on desktop, scrolls on phones
  neckView: NeckView | null;
  setNeckView: (view: NeckView) => void;

  // Tuning Actions
  setTuning: (tuning: string[], name: string) => void;

  // Audio Actions
  setAudioLoaded: (loaded: boolean) => void;
  setVolume: (volume: number) => void;
  setPlaybackMode: (mode: PlaybackMode) => void;
  setInstrument: (instrument: Instrument) => void;

  // Key Context Actions
  setKeyContext: (keyContext: KeyContext | null) => void;

  // Library Panel
  isLibraryOpen: boolean;
  activeLibraryTab: string;
  matchCount: number;
  openLibrary: (tabId?: string) => void;
  closeLibrary: () => void;
  setActiveLibraryTab: (tabId: string) => void;
  setMatchCount: (count: number) => void;
}

/**
 * Shared store for state that's common across Fret Atlas apps.
 * Both Chord Compass and Scale Sage use this for tuning and audio settings.
 */
export const useSharedStore = create<SharedState>((set, get) => ({
  // Tuning State - defaults to Standard tuning
  tuning: [...STANDARD_TUNING],
  tuningName: 'Standard',

  // Audio State
  isAudioLoaded: false,
  volume: -12, // dB
  playbackMode: 'strum',
  currentInstrument: 'guitar',

  // Key Context
  keyContext: null,

  // Fretboard orientation
  handedness: getInitialHandedness(),
  toggleHandedness: () => {
    const handedness: Handedness = get().handedness === 'left' ? 'right' : 'left';
    set({ handedness });
    try {
      localStorage.setItem(HANDEDNESS_STORAGE_KEY, handedness);
    } catch {
      // localStorage not available
    }
  },

  // Neck size
  neckView: getInitialNeckView(),
  setNeckView: (neckView: NeckView) => {
    set({ neckView });
    try {
      localStorage.setItem(NECK_VIEW_STORAGE_KEY, neckView);
    } catch {
      // localStorage not available
    }
  },

  // Tuning Actions
  setTuning: (tuning: string[], name: string) => {
    set({ tuning, tuningName: name });
  },

  // Audio Actions
  setAudioLoaded: (loaded: boolean) => {
    set({ isAudioLoaded: loaded });
  },

  setVolume: (volume: number) => {
    set({ volume: Math.max(-60, Math.min(0, volume)) });
  },

  setPlaybackMode: (mode: PlaybackMode) => {
    set({ playbackMode: mode });
  },

  setInstrument: (instrument: Instrument) => {
    set({ currentInstrument: instrument });
  },

  // Key Context Actions
  setKeyContext: (keyContext: KeyContext | null) => {
    set({ keyContext });
  },

  // Library Panel
  isLibraryOpen: false,
  activeLibraryTab: 'library',
  matchCount: 0,
  openLibrary: (tabId?: string) => set((state) => ({
    isLibraryOpen: true,
    activeLibraryTab: tabId ?? state.activeLibraryTab,
  })),
  closeLibrary: () => set({ isLibraryOpen: false }),
  setActiveLibraryTab: (tabId: string) => set({ activeLibraryTab: tabId }),
  setMatchCount: (count: number) => set({ matchCount: count }),
}));
