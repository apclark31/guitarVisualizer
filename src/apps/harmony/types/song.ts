// Harmony Explorer: a melody with chords on one timeline

import type { KeyContext, StringIndex } from '../../../shared/types';

export type TimeSignature = '2/4' | '3/4' | '4/4' | '3/8' | '6/8' | '9/8' | '12/8';

/** One place on the neck */
export interface NeckPosition {
  stringIndex: StringIndex;
  fret: number;
}

/** All positions and lengths are counted in sixteenth notes */
export interface MelodyNote {
  id: string;
  /** Pitch, or null for a rest */
  midi: number | null;
  length: number;
  /** Where the player put it. Ignored when the tuning no longer gives this pitch there */
  position?: NeckPosition;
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

/** The parts of a song that make sound */
export type PlayableSong = Pick<Song, 'timeSignature' | 'tempo' | 'melody' | 'chords'>;
