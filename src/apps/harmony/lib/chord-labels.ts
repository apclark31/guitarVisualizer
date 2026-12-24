import { Note } from '@tonaljs/tonal';
import type { KeyContext } from '../../../shared/types';
import { getDiatonicChords, getFamilyForType, QUALITY_TO_SYMBOL } from '../../chords/config/constants';

/** Short chord name, e.g. "Am7". Plain major is just the root */
export function getChordName(root: string, quality: string): string {
  return quality === 'Major' ? root : `${root}${QUALITY_TO_SYMBOL[quality] ?? ` ${quality}`}`;
}

/**
 * Roman numeral in the key, or '' when the root is outside it. Upper or lower
 * case follows the chord itself, so D major in A minor is IV rather than iv.
 */
export function getChordNumeral(root: string, quality: string, key: KeyContext): string {
  // By pitch, as Bb and A# are the same root
  const numeral = getDiatonicChords(key.root, key.type)
    .find((c) => Note.chroma(c.root) === Note.chroma(root))
    ?.numeral.replace('°', '');
  if (!numeral) return '';
  const family = getFamilyForType(quality);
  if (quality === 'Minor 7♭5') return `${numeral.toLowerCase()}ø7`;
  if (family === 'Diminished') return `${numeral.toLowerCase()}°`;
  const base = family === 'Minor' ? numeral.toLowerCase() : numeral.toUpperCase();
  if (quality === 'Major 7') return `${base}maj7`;
  return quality.endsWith(' 7') ? `${base}7` : base;
}
