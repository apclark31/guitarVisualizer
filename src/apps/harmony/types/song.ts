// Harmony Explorer: a melody with chords on one timeline

import type { KeyContext } from '../../../shared/types';

export type TimeSignature = '2/4' | '3/4' | '4/4' | '3/8' | '6/8' | '9/8' | '12/8';

/** Which half of Harmony is on screen */
export type HarmonyView = 'progression' | 'explorer';

/** All positions and lengths are counted in sixteenth notes */
export interface MelodyNote {
  id: string;
  /** Pitch, or null for a rest */
  midi: number | null;
  length: number;
  /** Held over from the note before, without a new attack. Only counts when the pitch matches */
  isTied?: boolean;
}

export interface ChordBlock {
  id: string;
  start: number;
  length: number;
  root: string;
  /** Quality name as used by chord-data (e.g., "Minor 7") */
  quality: string;
  voicingIndex: number;
  /** Held over from the block before. Only counts when the chord matches and the blocks touch */
  isTied?: boolean;
}

export interface Song {
  id: string;
  name: string;
  key: KeyContext;
  timeSignature: TimeSignature;
  /** Quarter notes per minute */
  tempo: number;
  /** Notes and rests in order, back to back from the start */
  melody: MelodyNote[];
  /** Ordered by start. Gaps are allowed, overlaps are not */
  chords: ChordBlock[];
}
