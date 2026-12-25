// Shared types used across Fret Atlas apps (Chord Compass, Scale Sage)

/** String index: 0 = Low E, 5 = High E */
export type StringIndex = 0 | 1 | 2 | 3 | 4 | 5;

/** Fret number: 0 = open, 1-22 = fretted, null = muted */
export type FretNumber = number | null;

/** Physical state of each guitar string */
export type GuitarStringState = Record<StringIndex, FretNumber>;

/** Multi-note state for scale exploration (multiple frets per string) */
export type MultiNoteGuitarState = Record<StringIndex, number[]>;

/** Playback modes for audio */
export type PlaybackMode = 'block' | 'strum' | 'arpeggio';

/** Instrument selection for audio playback */
export type Instrument = 'guitar' | 'piano';

/** Note display mode */
export type DisplayMode = 'notes' | 'intervals';

/** Fretboard orientation: 'left' mirrors the neck so the nut is on the right */
export type Handedness = 'right' | 'left';

/** How the neck fits the screen: shrink to show every fret, or keep it large and scroll */
export type NeckView = 'fit' | 'scroll';

/** Interval type for color coding */
export type IntervalType = 'root' | 'third' | 'fifth' | 'seventh' | 'extension';

/** Highlighted note on fretboard (for scale/chord display) */
export interface HighlightedNote {
  stringIndex: StringIndex;
  fret: number;
  note: string;
  interval?: string;
  isRoot?: boolean;
  color?: string;
  /** Draw quietly, as background to the main notes: a small gray dot, or an outlined note */
  emphasis?: 'dot' | 'ring';
  /** Don't scroll the neck to this note, e.g. because it was just tapped */
  keepsView?: boolean;
}

/** A melody note on the neck. Drawn as a square tag, so it doesn't look like part of the chord */
export interface MelodyTag {
  stringIndex: StringIndex;
  fret: number;
  note: string;
  /** Outline in the chord's color, when the chord has this very note too */
  chordColor?: string;
  /** Don't scroll the neck to this note, e.g. because it was just tapped */
  keepsView?: boolean;
}

/** What Harmony shows in the neck's place */
export type SongView = 'blocks' | 'tab';
/** Melody and chords on a staff each, or together on one */
export type TabTracks = 'two' | 'one';
/** Stems and beams under the staff, or a line for as long as a note rings */
export type TabRhythmStyle = 'stems' | 'lines';
/** Which frets the arrows and dragging go through. Any fret can still be tapped or typed */
export type TabSteps = 'key' | 'all';

/** Key types (major/minor) */
export type KeyType = 'major' | 'minor';

/** Key context state */
export interface KeyContext {
  root: string;
  type: KeyType;
}

/** Mode for changing tuning with notes on fretboard */
export type TuningChangeMode = 'adapt' | 'keep' | 'clear';

/** Fretboard display configuration */
export interface FretboardConfig {
  /** Notes to highlight on the fretboard */
  highlightedNotes?: HighlightedNote[];
  /** Root note for interval coloring */
  rootNote?: string | null;
  /** Display mode (notes or intervals) */
  displayMode: DisplayMode;
  /** Current tuning */
  tuning: readonly string[];
  /** Whether frets are clickable */
  interactive?: boolean;
}
