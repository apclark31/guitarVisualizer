/**
 * Turns the songs that come with Harmony into playable ones, and gives each its address
 */

import { Note } from '@tonaljs/tonal';
import { FRET_COUNT, STANDARD_TUNING } from '../../../shared/config/constants';
import type { KeyContext } from '../../../shared/types';
import { encodeKeyForUrl, KEY_OPTIONS } from '../../chords/config/constants';
import { EXAMPLE_SONGS } from '../config/example-songs';
import type { ExampleSong } from '../config/example-songs';
import type { ChordBlock, MelodyNote, Song } from '../types/song';
import { changeKey } from './melody-edit';
import { encodeSong } from './song-link';
import { getBarLength, getNoteSpots } from './song-timeline';

export const HARMONY_PATH = '/harmony/';
export const SONGS_PATH = '/harmony/songs/';

const QUALITY_BY_SUFFIX: Record<string, string> = {
  '': 'Major',
  m: 'Minor',
  '7': 'Dominant 7',
  m7: 'Minor 7',
  maj7: 'Major 7',
  m7b5: 'Minor 7♭5',
};

function parseTokens(bars: readonly string[]): { value: string; length: number; isTied: boolean }[] {
  return bars.flatMap((bar) =>
    bar.split(' ').filter(Boolean).map((token) => {
      const [value, length] = token.replace('~', '').split(':');
      return { value, length: Number(length), isTied: token.endsWith('~') };
    })
  );
}

/** Build a playable song from an example */
export function buildSong({ id, name, key, timeSignature, tempo, melody, chords }: ExampleSong): Song {
  const notes = parseTokens(melody).map<MelodyNote>(({ value, length, isTied }, i) => ({
    id: `${id}-note-${i}`,
    midi: value === '-' ? null : Note.midi(value),
    length,
    isTied,
  }));

  const barLength = getBarLength(timeSignature);
  const blocks = chords.flatMap<ChordBlock>((bar, barIndex) => {
    let start = barIndex * barLength;
    return parseTokens([bar]).map(({ value, length, isTied }, i) => {
      const [, root, suffix] = value.match(/^([A-G][#b]?)(.*)$/) ?? [];
      const block = {
        id: `${id}-chord-${barIndex}-${i}`,
        start,
        length,
        root,
        quality: QUALITY_BY_SUFFIX[suffix],
        voicingIndex: 0,
        isTied,
      };
      start += length;
      return block;
    });
  });

  return { id, name, key, timeSignature, tempo, melody: notes, chords: blocks };
}

const isSameKey = (a: KeyContext, b: KeyContext) => a.root === b.root && a.type === b.type;

const SEMITONES_TO_RELATIVE = { major: 9, minor: 3 } as const;

/** The key with the same notes in the other mode: A minor for C major */
function getRelativeKey(key: KeyContext): KeyContext {
  const chroma = ((Note.chroma(key.root) ?? 0) + SEMITONES_TO_RELATIVE[key.type]) % 12;
  const relative = KEY_OPTIONS.find((k) => k.type !== key.type && Note.chroma(k.root) === chroma);
  return relative ? { root: relative.root, type: relative.type } : key;
}

const findExample = (id: string) => EXAMPLE_SONGS.find((song) => song.id === id);

/**
 * A song that comes with Harmony, or null. Pass a key to move it there. One written in major
 * goes to the relative major of a minor key, which has the same notes, and the other way around.
 */
export function getExampleById(id: string, key?: KeyContext | null): Song | null {
  const example = findExample(id);
  if (!example) return null;
  const song = buildSong(example);
  if (!key) return song;
  const isPlayable = (midi: number) => getNoteSpots(midi, STANDARD_TUNING, FRET_COUNT).length > 0;
  return changeKey(song, key.type === song.key.type ? key : getRelativeKey(key), isPlayable);
}

/** Where a song lives. The key is only in there when it isn't the song's own */
export function getExamplePath(id: string, key?: KeyContext | null): string {
  const example = findExample(id);
  const isMoved = example && key && !isSameKey(key, example.key);
  return `${SONGS_PATH}${id}/${isMoved ? `?k=${encodeKeyForUrl(key.root, key.type)}` : ''}`;
}

/** The song id in an address, or null */
export function getLinkedSongId(pathname: string): string | null {
  return pathname.match(/^\/harmony\/songs\/([^/]+)\/?$/)?.[1] ?? null;
}

/** The link to share: short for a song nobody changed, otherwise with everything in it */
export function getSharePath(song: Song): string {
  const encoded = encodeSong(song).toString();
  const original = getExampleById(song.id, song.key);
  return original && encodeSong(original).toString() === encoded
    ? getExamplePath(song.id, song.key)
    : `${HARMONY_PATH}?${encoded}`;
}
