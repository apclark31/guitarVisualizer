import { PLAYBACK_TIMING } from '../../../shared/config/constants';

/** Tempo limits, in quarter notes per minute */
export const MIN_TEMPO = 40;
export const MAX_TEMPO = 240;
export const DEFAULT_TEMPO = 100;

/** How many edits can be undone */
export const UNDO_LIMIT = 100;

/** Tempo changes closer together than this, in ms, are one step to undo */
export const TEMPO_STEP_MS = 1000;

/** Length of the first note in a new melody, in sixteenth notes: a quarter note */
export const DEFAULT_NOTE_LENGTH = 4;

/** Two taps on the same fret within this time add or update a note, in ms */
export const DOUBLE_TAP_MS = 350;

/** Explorer song playback. Times are in seconds unless noted */
export const SONG_PLAYBACK = {
  /** Pause before the first note, so it is never cut off */
  LEAD_IN: 0.1,
  /** How far ahead notes are queued. Longer than a throttled timer tick */
  LOOK_AHEAD: 0.4,
  QUEUE_INTERVAL_MS: 100,
  MELODY_VELOCITY: 1,
  /** Tighter than the preview strum, so chords land with the melody */
  CHORDS_UNDER_MELODY: { STRUM_DELAY: 0.018, VELOCITY: 0.45, MAX_DURATION: Infinity },
  /** Same strum as tapping a chord */
  CHORDS_ALONE: { STRUM_DELAY: PLAYBACK_TIMING.STRUM_DELAY, VELOCITY: 1, MAX_DURATION: PLAYBACK_TIMING.NOTE_DURATION },
} as const;

/** Width of one sixteenth note on the timeline, in px */
export const TIMELINE_STEP_WIDTH = 14;
