import { describe, expect, it } from 'vitest';
import { CHROMATIC_NOTES } from '../config/constants';
import { decodeKeyFromUrl, encodeKeyForUrl, KEY_OPTIONS } from '../../apps/chords/config/constants';
import { decodeNoteFromUrl, encodeNoteForUrl } from './url-notes';

describe('note names in shared links', () => {
  it.each([...CHROMATIC_NOTES, 'Bb', 'Eb'])('round-trips %s without a "#"', (note) => {
    const encoded = encodeNoteForUrl(note);
    expect(encoded).not.toContain('#');
    expect(decodeNoteFromUrl(encoded)).toBe(note);
  });

  it('still reads older links that use "#"', () => {
    expect(decodeNoteFromUrl('F#')).toBe('F#');
    expect(decodeKeyFromUrl('F#min')).toEqual({ root: 'F#', type: 'minor' });
  });

  it('round-trips every key without a "#"', () => {
    for (const { root, type } of KEY_OPTIONS) {
      const encoded = encodeKeyForUrl(root, type);
      expect(encoded).not.toContain('#');
      expect(decodeKeyFromUrl(encoded)).toEqual({ root, type });
    }
  });
});
