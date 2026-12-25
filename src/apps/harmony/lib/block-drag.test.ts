import { describe, expect, it } from 'vitest';
import type { ChordBlock, MelodyNote } from '../types/song';
import { applyDrag } from './block-drag';
import type { BlockDrag } from './block-drag';

const chord = (root: string, start: number, length = 4): ChordBlock =>
  ({ id: root, root, start, length, quality: 'Major', voicingIndex: 0 });
const note = (id: string, midi: number | null, length = 4): MelodyNote => ({ id, midi, length });
const CHORDS = [chord('C', 0), chord('G', 4), chord('A', 8)];
const MELODY = [note('a', 60), note('b', 62, 2), note('c', 64, 2), note('d', 65)];

const showChords = (chords?: ChordBlock[]) => chords?.map((c) => `${c.root}@${c.start}+${c.length}`).join(' ') ?? null;
const dragChord = (drag: Omit<BlockDrag, 'lane'>, melody: MelodyNote[] = []) =>
  showChords(applyDrag({ melody, chords: CHORDS }, { lane: 'chords', ...drag })?.chords);
const dragNote = (drag: Omit<BlockDrag, 'lane'>, chords: ChordBlock[] = []) =>
  applyDrag({ melody: MELODY, chords }, { lane: 'melody', ...drag })?.melody.map((n) => `${n.id}${n.length}`).join(' ') ?? null;

describe('moving a chord without a melody', () => {
  it('makes room for it, before or after the chord it lands on', () => {
    expect(dragChord({ id: 'C', mode: 'move', by: 4 })).toBe('G@0+4 C@4+4 A@8+4');
    expect(dragChord({ id: 'C', mode: 'move', by: 8 })).toBe('G@0+4 A@4+4 C@8+4');
    expect(dragChord({ id: 'A', mode: 'move', by: -7 })).toBe('C@0+4 A@4+4 G@8+4');
    expect(dragChord({ id: 'A', mode: 'move', by: -20 })).toBe('A@0+4 C@4+4 G@8+4');
  });
  it('can leave a rest after the last one', () => {
    expect(dragChord({ id: 'A', mode: 'move', by: 4 })).toBe('C@0+4 G@4+4 A@12+4');
  });
  it('changes nothing for a small wobble', () => {
    expect(dragChord({ id: 'G', mode: 'move', by: 0.9 })).toBeNull();
    expect(dragChord({ id: 'G', mode: 'stretch', by: -0.9 })).toBeNull();
  });
});

describe('moving a chord under a melody', () => {
  it('replaces what it lands on, and nothing else moves', () => {
    expect(dragChord({ id: 'C', mode: 'move', by: 4 }, MELODY)).toBe('C@4+4 A@8+4');
    expect(dragChord({ id: 'C', mode: 'move', by: 6 }, MELODY)).toBe('G@4+2 C@6+4 A@10+2');
  });
  it('lands on a note that is close, even between grid lines', () => {
    const offGrid = [note('a', 60, 5), note('b', 62, 3)];
    expect(dragChord({ id: 'C', mode: 'move', by: 5.4 }, offGrid)).toBe('G@4+1 C@5+4 A@9+3');
  });
});

describe('stretching', () => {
  it('follows the same rules as the Length buttons', () => {
    expect(dragChord({ id: 'C', mode: 'stretch', by: 4.3 })).toBe('C@0+8 G@8+4 A@12+4');
    expect(dragChord({ id: 'C', mode: 'stretch', by: 2 }, MELODY)).toBe('C@0+6 G@6+2 A@8+4');
  });
  it('never gets shorter than a sixteenth', () => {
    expect(dragChord({ id: 'A', mode: 'stretch', by: -30 })).toBe('C@0+4 G@4+4 A@8+1');
    expect(dragNote({ id: 'd', mode: 'stretch', by: -30 })).toBe('a4 b2 c2 d1');
  });
  it('moves later notes along', () => expect(dragNote({ id: 'a', mode: 'stretch', by: 2 })).toBe('a6 b2 c2 d4'));
});

describe('moving a note', () => {
  it('changes its place in the melody', () => {
    expect(dragNote({ id: 'a', mode: 'move', by: 3 })).toBe('b2 c2 a4 d4');
    expect(dragNote({ id: 'd', mode: 'move', by: -8 })).toBe('d4 a4 b2 c2');
    expect(dragNote({ id: 'a', mode: 'move', by: 50 })).toBe('b2 c2 d4 a4');
  });
  it('does nothing when it stays', () => expect(dragNote({ id: 'b', mode: 'move', by: 0.5 })).toBeNull());
});
