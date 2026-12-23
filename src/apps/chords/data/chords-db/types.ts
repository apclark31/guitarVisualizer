/**
 * TypeScript types for the trimmed chords-db data (guitar.min.json)
 * Source: https://github.com/tombatossals/chords-db
 */

/** A single chord voicing/position on the fretboard */
export interface ChordsDbPosition {
  /** Fret string for each string. 'x' = muted, '0'-'9' = fret, '(10)' = fret 10+ */
  frets: string;
  /** The fret number where position 1 starts (for positions up the neck) */
  baseFret: number;
}

/** A chord with all its voicing positions */
export interface ChordsDbChord {
  /** Chord quality suffix (e.g., "major", "minor", "7", "m7") */
  suffix: string;
  /** Array of voicing positions for this chord */
  positions: ChordsDbPosition[];
}

/** Root structure of guitar.min.json */
export interface ChordsDbData {
  /** Chords indexed by root note (C, Csharp, D, Eb, etc.) */
  chords: Record<string, ChordsDbChord[]>;
}
