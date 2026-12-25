import { describe, expect, it } from 'vitest';
import { EXAMPLE_SONGS } from '../config/example-songs';
import { getExampleById } from './build-song';
import type { Song } from '../types/song';
import { decodeSong, encodeSong, getChordsFromDegrees } from './song-link';

const open = (query: string) => decodeSong(new URLSearchParams(query));
const C_MAJOR = { root: 'C', type: 'major' } as const;
const song = (changes: Partial<Song>): Song => ({
  id: 's', name: 'S', key: C_MAJOR, timeSignature: '4/4', tempo: 100, melody: [], chords: [], ...changes,
});
/** Everything but ids and names, which a link doesn't carry */
const content = ({ key, timeSignature, tempo, melody, chords }: Song) => ({
  key, timeSignature, tempo,
  melody: melody.map(({ midi, length, position, isTied }) => [midi, length, position ?? null, Boolean(isTied)]),
  chords: chords.map((c) => [c.start, c.length, c.root, c.quality, c.voicingIndex, Boolean(c.isTied)]),
});

describe('links shared before songs had lengths', () => {
  it('open with one bar per chord', () => {
    const shared = open('k=Cmaj&p=1,5,6,4&bpm=90');
    expect(shared?.tempo).toBe(90);
    expect(shared?.chords.map((c) => [c.root, c.quality, c.start, c.length])).toEqual([
      ['C', 'Major', 0, 16], ['G', 'Major', 16, 16], ['A', 'Minor', 32, 16], ['F', 'Major', 48, 16],
    ]);
  });
  it('are still what a plain progression makes', () => {
    const chords = getChordsFromDegrees([1, 5, 6, 4], C_MAJOR, 16);
    expect(decodeURIComponent(encodeSong(song({ chords, tempo: 90 })).toString())).toBe('k=Cmaj&p=1,5,6,4&bpm=90');
  });
});

describe('a round trip', () => {
  it('keeps lengths, rests, voicings, ties and chords from outside the key', () => {
    const original = song({
      chords: [
        { id: 'a', start: 0, length: 4, root: 'C', quality: 'Major', voicingIndex: 2 },
        { id: 'b', start: 8, length: 6, root: 'F#', quality: 'Minor 7♭5', voicingIndex: 0 },
        { id: 'c', start: 14, length: 2, root: 'F#', quality: 'Minor 7♭5', voicingIndex: 0, isTied: true },
        { id: 'd', start: 16, length: 4, root: 'Bb', quality: '6/9', voicingIndex: 0 },
      ],
      melody: [
        { id: 'n', midi: 64, length: 3, position: { stringIndex: 5, fret: 0 } },
        { id: 'o', midi: null, length: 1 },
        { id: 'p', midi: 67, length: 4 }, { id: 'q', midi: 67, length: 4, isTied: true },
      ],
    });
    expect(content(open(encodeSong(original).toString())!)).toEqual(content(original));
  });
  it.each(EXAMPLE_SONGS.map((s) => s.id))('keeps the example %s', (id) => {
    const example = getExampleById(id)!;
    expect(content(open(encodeSong(example).toString())!)).toEqual(content(example));
  });
});

describe('links that are not right', () => {
  it('need a key', () => expect([open('p=1,5'), open('k=Hmaj&p=1')]).toEqual([null, null]));
  it('keep the tempo playable', () => {
    expect(['abc', '0', '-5', '999999', '1'].map((bpm) => open(`k=Cmaj&bpm=${bpm}`)?.tempo)).toEqual([100, 100, 100, 240, 40]);
  });
  it('skip what cannot be read, and chords that overlap', () => {
    const shared = open('k=Cmaj&ts=7/4&c=0.4.C.Major.0_x.4.C.Major.0_2.4.D.Minor.0_4.0.D.Minor.0_4.4.Z.Major.0_4.4.D.Nope.0_4.4.G.Major.0&m=64.4_999.4_64.0_r.4_<b>');
    expect(shared?.timeSignature).toBe('4/4');
    expect(shared?.chords.map((c) => c.root)).toEqual(['C', 'G']);
    expect(shared?.melody.map((n) => n.midi)).toEqual([64, null]);
  });
});
