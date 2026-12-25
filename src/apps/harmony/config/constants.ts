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

/** Dragging on the timeline */
export const TIMELINE_DRAG = {
  /** Blocks land on eighth notes, in sixteenths */
  GRID: 2,
  /** An edge in the other lane this close wins over the grid, in sixteenths */
  EDGE_PULL: 0.75,
  /** Movement before a press becomes a drag, in px */
  THRESHOLD: 5,
  /** Press this long to pick a block up, in ms. Moving sooner scrolls */
  HOLD_MS: 250,
  /** This close to a side, the timeline scrolls along. In px, and px per frame */
  SCROLL_ZONE: 36,
  SCROLL_SPEED: 5,
} as const;

/** Width of one sixteenth note on the timeline, in px */
export const TIMELINE_STEP_WIDTH = 14;
/** The same while editing in tab, where every note has to be easy to hit */
export const TAB_EDIT_STEP_WIDTH = { phone: 22, desktop: 20 } as const;
/** Before the first bar line of the tablature, for the string names, in px */
export const TAB_PAD = 26;
/** From the start of a beat to the middle of its numbers, in px */
export const getNumberOffset = (stepWidth: number) => (stepWidth > TIMELINE_STEP_WIDTH ? 12 : 9);
