import { Note } from '@tonaljs/tonal';
import { describe, expect, it } from 'vitest';
import { FRET_COUNT, STANDARD_TUNING, TUNING_PRESETS } from '../../../shared/config/constants';
import type { GuitarStringState, KeyContext } from '../../../shared/types';
import { getScale } from '../../scales/lib/scale-data';
import type { ScaleOverlaySettings } from '../types';
import { getScaleOverlay, OVERLAY_SCALES, resolveOverlayScale } from './scale-overlay';

const ON: ScaleOverlaySettings = { isOn: true, scaleType: null, range: 'chord', showRings: true };
const C_MAJOR: KeyContext = { root: 'C', type: 'major' };
const EMPTY: GuitarStringState = { 0: null, 1: null, 2: null, 3: null, 4: null, 5: null };
const C_CHORD: GuitarStringState = { 0: null, 1: 3, 2: 2, 3: 0, 4: 1, 5: 0 };
const G_CHORD: GuitarStringState = { 0: 3, 1: 2, 2: 0, 3: 0, 4: 0, 5: 3 };

const overlay = (settings: Partial<ScaleOverlaySettings> = {}, chord = C_CHORD, root: string | null = 'C') =>
  getScaleOverlay({ ...ON, ...settings }, C_MAJOR, STANDARD_TUNING, chord, root);

describe('getScaleOverlay', () => {
  it('shows nothing when off or without a key', () => {
    expect(overlay({ isOn: false })).toEqual([]);
    expect(getScaleOverlay(ON, null, STANDARD_TUNING, C_CHORD, 'C')).toEqual([]);
  });

  it('never covers the chord itself', () => {
    const covered = overlay({ range: 'neck' }).filter((n) => C_CHORD[n.stringIndex] === n.fret);
    expect(covered).toEqual([]);
  });

  it('stays close to the chord unless the whole neck is chosen', () => {
    const near = overlay();
    const neck = overlay({ range: 'neck' });
    expect(Math.max(...near.map((n) => n.fret))).toBe(5);
    expect(Math.max(...neck.map((n) => n.fret))).toBe(FRET_COUNT);
    expect(near.length).toBeLessThan(neck.length / 2);
  });

  it('shows the whole neck when no chord is selected', () => {
    const notes = overlay({}, EMPTY, null);
    expect(Math.max(...notes.map((n) => n.fret))).toBe(FRET_COUNT);
    expect(notes.every((n) => n.emphasis === 'dot')).toBe(true);
  });

  it('rings only the current chord tones, so rings move while the scale stays', () => {
    const rings = (chord: GuitarStringState, root: string) =>
      [...new Set(overlay({ range: 'neck' }, chord, root).filter((n) => n.emphasis === 'ring').map((n) => n.note))].sort();
    expect(rings(C_CHORD, 'C')).toEqual(['C', 'E', 'G']);
    expect(rings(G_CHORD, 'G')).toEqual(['B', 'D', 'G']);
  });

  it('labels rings from the chord root, not the key', () => {
    const ring = overlay({ range: 'neck' }, G_CHORD, 'G').find((n) => n.note === 'B' && n.emphasis === 'ring');
    expect(ring?.interval).toBe('3');
  });

  it('can show chord tones as plain dots', () => {
    expect(overlay({ showRings: false, range: 'neck' }).some((n) => n.emphasis === 'ring')).toBe(false);
  });

  it.each(TUNING_PRESETS.map(({ name, notes }) => ({ name, notes })))('only shows scale notes in $name', ({ notes }) => {
    const chromas = getScale('C', 'major')!.notes.map((n) => Note.chroma(n));
    const wrong = getScaleOverlay({ ...ON, range: 'neck' }, C_MAJOR, notes, EMPTY, null).filter(
      (n) => !chromas.includes((Note.midi(notes[n.stringIndex])! + n.fret) % 12)
    );
    expect(wrong).toEqual([]);
  });
});

describe('scale choices', () => {
  it('falls back to the plain scale when the key type changes', () => {
    expect(resolveOverlayScale('major', 'major-pentatonic').type).toBe('major-pentatonic');
    expect(resolveOverlayScale('minor', 'major-pentatonic').type).toBe('minor');
  });

  it('never offers two scales with the same notes', () => {
    for (const scales of Object.values(OVERLAY_SCALES)) {
      const noteSets = scales.map(({ type }) =>
        getScale('C', type)!.notes.map((n) => Note.chroma(n)).sort((a, b) => a - b).join()
      );
      expect(new Set(noteSets).size).toBe(scales.length);
    }
  });
});
