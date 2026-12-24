/**
 * Scale overlay: the key's scale shown quietly behind the current chord, so you can
 * see what else to play over it.
 */

import { Note } from '@tonaljs/tonal';
import { getIntervalColor } from '../../../shared/config/theme';
import type {
  GuitarStringState,
  HighlightedNote,
  KeyContext,
  KeyType,
  StringIndex,
} from '../../../shared/types';
import { getScale } from '../../scales/lib/scale-data';
import { getScaleNotes } from '../../scales/lib/scale-positions';
import type { ScaleType } from '../../scales/store/useScaleStore';
import type { ScaleOverlaySettings } from '../types';

interface OverlayScale {
  type: ScaleType;
  label: string;
}

/** Scales offered per key type, plainest first. Each has a different set of notes. */
export const OVERLAY_SCALES: Record<KeyType, readonly OverlayScale[]> = {
  major: [
    { type: 'major', label: 'Major' },
    { type: 'major-pentatonic', label: 'Major Pentatonic' },
    { type: 'major-blues', label: 'Major Blues' },
    { type: 'mixolydian', label: 'Mixolydian' },
    { type: 'lydian', label: 'Lydian' },
  ],
  minor: [
    { type: 'minor', label: 'Natural Minor' },
    { type: 'minor-pentatonic', label: 'Minor Pentatonic' },
    { type: 'blues', label: 'Blues' },
    { type: 'harmonic-minor', label: 'Harmonic Minor' },
    { type: 'dorian', label: 'Dorian' },
  ],
};

/** Frets shown on either side of the chord in the "near the chord" range */
const FRETS_BELOW_CHORD = 1;
const FRETS_ABOVE_CHORD = 2;

/** Interval names from the chord root, matching the labels on the chord's own notes */
const CHORD_INTERVAL_LABELS = ['R', '♭2', '2', '♭3', '3', '4', '♭5', '5', '♯5', '6', '♭7', '7'];

/** The chosen scale, or the key's plain scale if the choice doesn't suit this key */
export function resolveOverlayScale(keyType: KeyType, chosen: ScaleType | null): OverlayScale {
  const scales = OVERLAY_SCALES[keyType];
  return scales.find(({ type }) => type === chosen) ?? scales[0];
}

/**
 * Scale notes to draw behind the chord. Leaves out the frets the chord already uses.
 */
export function getScaleOverlay(
  settings: ScaleOverlaySettings,
  keyContext: KeyContext | null,
  tuning: readonly string[],
  chordShape: GuitarStringState,
  chordRoot: string | null
): HighlightedNote[] {
  if (!settings.isOn || !keyContext) return [];

  const scale = getScale(keyContext.root, resolveOverlayScale(keyContext.type, settings.scaleType).type);
  if (!scale) return [];

  const chordNotes = Object.entries(chordShape)
    .filter((entry): entry is [string, number] => entry[1] !== null)
    .map(([stringIndex, fret]) => ({
      fret,
      chroma: ((Note.midi(tuning[Number(stringIndex)]) ?? 0) + fret) % 12,
    }));
  const chordFrets = chordNotes.map(({ fret }) => fret);
  const chordChromas = new Set(chordNotes.map(({ chroma }) => chroma));
  const rootChroma = chordRoot ? Note.chroma(chordRoot) : undefined;

  // With no chord on the neck there is nothing to be near, so show everything
  const isWholeNeck = settings.range === 'neck' || chordFrets.length === 0;
  const lowest = isWholeNeck ? -Infinity : Math.min(...chordFrets) - FRETS_BELOW_CHORD;
  const highest = isWholeNeck ? Infinity : Math.max(...chordFrets) + FRETS_ABOVE_CHORD;

  return getScaleNotes(scale, tuning)
    .filter(
      ({ stringIndex, fret }) =>
        fret >= lowest && fret <= highest && chordShape[stringIndex as StringIndex] !== fret
    )
    .map(({ stringIndex, fret, note }): HighlightedNote => {
      const chroma = Note.chroma(note);
      const isChordTone = rootChroma !== undefined && chordChromas.has(chroma);
      if (!isChordTone || !settings.showRings) {
        return { stringIndex, fret, note, emphasis: 'dot' };
      }
      const semitones = (chroma - rootChroma + 12) % 12;
      return {
        stringIndex,
        fret,
        note,
        interval: CHORD_INTERVAL_LABELS[semitones],
        color: getIntervalColor(semitones),
        emphasis: 'ring',
      };
    });
}
