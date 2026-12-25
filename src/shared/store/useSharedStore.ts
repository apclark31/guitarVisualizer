import { create } from 'zustand';
import type { PlaybackMode, Instrument, KeyContext, Handedness, NeckView, SongView, TabRhythmStyle, TabSteps, TabTracks } from '../types';
import { decodeTuningFromUrl, encodeTuningForUrl, STANDARD_TUNING } from '../config/constants';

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
const NECK_HIDDEN_STORAGE_KEY = 'fret-atlas-neck-hidden';

function getInitialNeckHidden(): boolean {
  try {
    return localStorage.getItem(NECK_HIDDEN_STORAGE_KEY) === 'true';
  } catch {
    // localStorage not available
    return false;
  }
}

const SONG_VIEW_STORAGE_KEY = 'fret-atlas-song-view';
const TAB_TRACKS_STORAGE_KEY = 'fret-atlas-tab-tracks';
const TAB_RHYTHM_STORAGE_KEY = 'fret-atlas-tab-rhythm';
const TAB_STEPS_STORAGE_KEY = 'fret-atlas-tab-steps';

/** A remembered choice, or the first option */
function loadChoice<T extends string>(key: string, options: readonly [T, ...T[]]): T {
  try {
    const stored = localStorage.getItem(key);
    return options.find((option) => option === stored) ?? options[0];
  } catch {
    // localStorage not available
    return options[0];
  }
}

function storeChoice(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // localStorage not available
  }
}

function getInitialNeckView(): NeckView | null {
  try {
    const stored = localStorage.getItem(NECK_VIEW_STORAGE_KEY);
    return stored === 'fit' || stored === 'scroll' ? stored : null;
  } catch {
    // localStorage not available
    return null;
  }
}

const TUNING_STORAGE_KEY = 'fret-atlas-tuning';

function getInitialTuning(): { tuning: string[]; name: string } {
  try {
    const stored = decodeTuningFromUrl(localStorage.getItem(TUNING_STORAGE_KEY) ?? '');
    if (stored) return stored;
  } catch {
    // localStorage not available
  }
  return { tuning: [...STANDARD_TUNING], name: 'Standard' };
}

const initialTuning = getInitialTuning();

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
  setHandedness: (handedness: Handedness) => void;

  // Neck size (persisted). null until chosen; see useNeckView for the default
  neckView: NeckView | null;
  setNeckView: (view: NeckView) => void;

  // Harmony can show the whole song in the neck's place (persisted)
  isNeckHidden: boolean;
  setNeckHidden: (isHidden: boolean) => void;

  // What is shown there, and how the tablature looks (persisted)
  songView: SongView;
  setSongView: (view: SongView) => void;
  tabTracks: TabTracks;
  setTabTracks: (tracks: TabTracks) => void;
  tabRhythm: TabRhythmStyle;
  setTabRhythm: (rhythm: TabRhythmStyle) => void;
  tabSteps: TabSteps;
  setTabSteps: (steps: TabSteps) => void;

  // Tuning Actions
  /** Change the tuning and remember it for next time */
  setTuning: (tuning: string[], name: string) => void;
  /** Use a shared link's tuning without replacing the remembered one */
  setTuningFromLink: (tuning: readonly string[], name: string) => void;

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
export const useSharedStore = create<SharedState>((set) => ({
  // Tuning State - last tuning chosen, or Standard
  tuning: initialTuning.tuning,
  tuningName: initialTuning.name,

  // Audio State
  isAudioLoaded: false,
  volume: -12, // dB
  playbackMode: 'strum',
  currentInstrument: 'guitar',

  // Key Context
  keyContext: null,

  // Fretboard orientation
  handedness: getInitialHandedness(),
  setHandedness: (handedness: Handedness) => {
    set({ handedness });
    try {
      localStorage.setItem(HANDEDNESS_STORAGE_KEY, handedness);
    } catch {
      // localStorage not available
    }
  },

  // Neck size
  isNeckHidden: getInitialNeckHidden(),
  setNeckHidden: (isNeckHidden: boolean) => {
    set({ isNeckHidden });
    try {
      localStorage.setItem(NECK_HIDDEN_STORAGE_KEY, String(isNeckHidden));
    } catch {
      // localStorage not available
    }
  },

  songView: loadChoice(SONG_VIEW_STORAGE_KEY, ['blocks', 'tab']),
  setSongView: (songView: SongView) => {
    set({ songView });
    storeChoice(SONG_VIEW_STORAGE_KEY, songView);
  },
  tabTracks: loadChoice(TAB_TRACKS_STORAGE_KEY, ['two', 'one']),
  setTabTracks: (tabTracks: TabTracks) => {
    set({ tabTracks });
    storeChoice(TAB_TRACKS_STORAGE_KEY, tabTracks);
  },
  tabRhythm: loadChoice(TAB_RHYTHM_STORAGE_KEY, ['stems', 'lines']),
  setTabRhythm: (tabRhythm: TabRhythmStyle) => {
    set({ tabRhythm });
    storeChoice(TAB_RHYTHM_STORAGE_KEY, tabRhythm);
  },
  tabSteps: loadChoice(TAB_STEPS_STORAGE_KEY, ['key', 'all']),
  setTabSteps: (tabSteps: TabSteps) => {
    set({ tabSteps });
    storeChoice(TAB_STEPS_STORAGE_KEY, tabSteps);
  },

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
    try {
      // encodeTuningForUrl returns '' for standard, which decodes back to the default
      localStorage.setItem(TUNING_STORAGE_KEY, encodeTuningForUrl(tuning));
    } catch {
      // localStorage not available
    }
  },

  setTuningFromLink: (tuning: readonly string[], name: string) => {
    set({ tuning: [...tuning], tuningName: name });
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
