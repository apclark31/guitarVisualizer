/**
 * Example songs for the Explorer
 *
 * Grooves are original to Fret Atlas. Traditional songs are in the public domain.
 * Don't add melodies that are still in copyright; chord progressions alone are fine.
 *
 * Written one bar per string so they are easy to check and edit:
 *   notes  "E4:4" is E4 for a quarter note, "-:4" a rest, a trailing "~" ties to the note before
 *   chords "Am:8 E7:8" is two chords of a half note each
 * Lengths are in sixteenth notes.
 */

import { Note } from '@tonaljs/tonal';
import type { KeyContext } from '../../../shared/types';
import { getBarLength } from '../lib/song-timeline';
import type { ChordBlock, MelodyNote, Song, TimeSignature } from '../types/song';

export type ExampleGroup = 'groove' | 'traditional';

export interface ExampleSong {
  id: string;
  name: string;
  group: ExampleGroup;
  key: KeyContext;
  timeSignature: TimeSignature;
  tempo: number;
  melody: readonly string[];
  /** One entry per melody bar. Empty for a bar without chords */
  chords: readonly string[];
}

const QUALITY_BY_SUFFIX: Record<string, string> = {
  '': 'Major',
  m: 'Minor',
  '7': 'Dominant 7',
  m7: 'Minor 7',
  maj7: 'Major 7',
  m7b5: 'Minor 7♭5',
};

// Repeated bars
const BLUES_LICK = 'E4:4 G4:2 A4:6 C5:4 A4:2 G4:4 A4:2';
const ROCK_HOOK = 'C5:1 C#5:3 A4:4 E5:4 A4:4';
const ROCK_BOOGIE = 'A3:2 C#4:2 E4:2 F#4:2 G4:2 F#4:2 E4:2 C#4:2';
const SURF_RIFF = 'E4:2 E4:2 G4:2 E4:2 B4:4 A4:2 G4:2';
const SURF_RIFF_UP = 'F#4:2 F#4:2 A4:2 F#4:2 D5:4 C5:2 A4:2';
const SAILOR_A = 'A4:2 A4:1 A4:1 A4:2 A4:1 A4:1';
const SAILOR_G = 'G4:2 G4:1 G4:1 G4:2 G4:1 G4:1';
const SAILOR_END = 'C5:2 A4:2 G4:2 E4:2 D4:4 D4:4';

export const EXAMPLE_SONGS: readonly ExampleSong[] = [
  {
    // 12-bar blues
    id: 'slow-burn-blues',
    name: 'Slow Burn Blues',
    group: 'groove',
    key: { root: 'A', type: 'major' },
    timeSignature: '12/8',
    tempo: 96,
    melody: [
      BLUES_LICK, 'A4:6 F#4:4 A4:2 D5:6 -:6', BLUES_LICK, 'E5:6 D5:4 C5:2 A4:6 -:6',
      'D5:4 D5:2 C5:6 A4:4 F#4:2 A4:6', 'D5:4 C5:2 A4:6 -:12', BLUES_LICK, 'C#5:6 A4:6 E4:6 -:6',
      'B4:4 B4:2 D5:6 B4:4 G#4:2 E4:6', 'A4:4 A4:2 C5:6 A4:4 F#4:2 D4:6', BLUES_LICK, 'A4:12 G#4:6 E4:6',
    ],
    chords: [
      'A7:12 A7:12', 'D7:12 D7:12', 'A7:12 A7:12', 'A7:12 A7:12',
      'D7:12 D7:12', 'D7:12 D7:12', 'A7:12 A7:12', 'A7:12 A7:12',
      'E7:12 E7:12', 'D7:12 D7:12', 'A7:12 A7:12', 'A7:12 E7:12',
    ],
  },
  {
    // Rock and roll, 12 bars, trading a hook with a boogie line
    id: 'jukebox-hop',
    name: 'Jukebox Hop',
    group: 'groove',
    key: { root: 'A', type: 'major' },
    timeSignature: '4/4',
    tempo: 172,
    melody: [
      ROCK_HOOK, ROCK_BOOGIE, ROCK_HOOK, ROCK_BOOGIE,
      'C5:4 C5:2 A4:2 D5:4 A4:4', 'D4:2 F#4:2 A4:2 B4:2 C5:2 B4:2 A4:2 F#4:2', ROCK_HOOK, ROCK_BOOGIE,
      'B4:2 D5:2 E5:4 D5:2 B4:2 G#4:4', 'A4:2 C5:2 D5:4 C5:2 A4:2 F#4:4', ROCK_HOOK, 'G#4:4 B4:4 A4:8',
    ],
    chords: [
      'A7:8 A7:8', 'A7:8 A7:8', 'A7:8 A7:8', 'A7:8 A7:8',
      'D7:8 D7:8', 'D7:8 D7:8', 'A7:8 A7:8', 'A7:8 A7:8',
      'E7:8 E7:8', 'D7:8 D7:8', 'A7:8 A7:8', 'E7:8 A7:8',
    ],
  },
  {
    // Jazz: ii - V - I in C major, then ii - V - i in A minor
    id: 'blue-hour',
    name: 'Blue Hour',
    group: 'groove',
    key: { root: 'A', type: 'minor' },
    timeSignature: '4/4',
    tempo: 132,
    melody: [
      '-:2 F4:2 A4:2 C5:2 E5:6 D5:2', 'B4:6 G4:2 F4:8', '-:2 E4:2 G4:2 B4:2 D5:6 C5:2', 'A4:6 F4:2 E4:8',
      '-:2 D4:2 F4:2 A4:2 C5:4 B4:4', 'G#4:4 B4:2 D5:2 C5:2 B4:2 G#4:4', 'A4:6 C5:2 E5:6 G5:2', 'E5:4 C5:4 A4:8',
    ],
    chords: ['Dm7:16', 'G7:16', 'Cmaj7:16', 'Fmaj7:16', 'Bm7b5:16', 'E7:16', 'Am7:16', 'Am7:16'],
  },
  {
    // i - VII - VI - V7
    id: 'surf-break',
    name: 'Surf Break',
    group: 'groove',
    key: { root: 'E', type: 'minor' },
    timeSignature: '4/4',
    tempo: 164,
    melody: [
      SURF_RIFF, SURF_RIFF_UP, 'G4:2 G4:2 C5:2 G4:2 E5:4 D5:2 C5:2', 'B4:4 D#5:4 F#5:8',
      SURF_RIFF, SURF_RIFF_UP, 'G4:2 C5:2 E5:4 D#5:2 B4:2 F#4:4', 'E4:12 -:4',
    ],
    chords: [
      'Em:8 Em:8', 'D:8 D:8', 'C:8 C:8', 'B7:8 B7:8',
      'Em:8 Em:8', 'D:8 D:8', 'C:8 B7:8', 'Em:16',
    ],
  },
  {
    // ii7 - V7 - Imaj7 - vi7
    id: 'lo-fi-sunday',
    name: 'Lo-fi Sunday',
    group: 'groove',
    key: { root: 'C', type: 'major' },
    timeSignature: '4/4',
    tempo: 78,
    melody: [
      '-:2 A4:2 C5:3 A4:1 F4:4 -:4', '-:2 G4:2 B4:3 A4:1 G4:4 F4:4', 'E4:6 G4:2 B4:6 G4:2', 'A4:8 -:4 G4:2 E4:2',
      '-:2 A4:2 C5:3 D5:1 C5:4 A4:4', 'B4:6 A4:2 G4:4 F4:4', 'E4:3 G4:3 B4:6 A4:2 G4:2', 'C5:12 -:4',
    ],
    chords: ['Dm7:16', 'G7:16', 'Cmaj7:16', 'Am7:16', 'Dm7:16', 'G7:16', 'Cmaj7:16', 'Am7:16'],
  },
  {
    // i - VI - III - VII
    id: 'night-drive',
    name: 'Night Drive',
    group: 'groove',
    key: { root: 'A', type: 'minor' },
    timeSignature: '4/4',
    tempo: 112,
    melody: [
      'A4:6 C5:2 E5:8', 'D5:2 C5:2 A4:4 C5:8', 'G4:6 C5:2 E5:4 D5:4', 'D5:12 B4:4',
      'A4:2 C5:2 E5:4 G5:8', 'F5:4 E5:4 C5:8', 'E5:6 D5:2 C5:4 G4:4', 'B4:4 D5:4 A4:8',
    ],
    chords: [
      'Am:8 Am:8', 'F:8 F:8', 'C:8 C:8', 'G:8 G:8',
      'Am:8 Am:8', 'F:8 F:8', 'C:8 C:8', 'G:8 Am:8',
    ],
  },
  {
    // Traditional. Musicaviva ABC transcription, moved from C minor to A minor
    id: 'st-james-infirmary',
    name: 'St. James Infirmary',
    group: 'traditional',
    key: { root: 'A', type: 'minor' },
    timeSignature: '4/4',
    tempo: 84,
    melody: [
      '-:12 A3:2 C4:2',
      'E4:4 E4:2 E4:2 D4:4 E4:4', 'C4:2 A3:6 -:4 A3:2 C4:2', 'E4:2 E4:6 A4:6 F4:2', 'E4:8 -:6 D#4:2',
      'E4:4 E4:2 E4:2 D4:4 E4:2 D4:2', 'C4:2 A3:6 -:4 A3:2 B3:2', 'C4:6 C4:2 C4:4 B3:4', 'A3:8 -:8',
    ],
    chords: [
      '',
      'Am:8 E7:8', 'Am:16', 'Am:8 Dm:8', 'E:16',
      'Am:8 E7:8', 'Am:16', 'F7:8 E7:8', 'Am:16',
    ],
  },
  {
    // Traditional. Musicaviva ABC transcription in 3/4, not the Animals' arrangement
    id: 'house-of-the-rising-sun',
    name: 'House of the Rising Sun',
    group: 'traditional',
    key: { root: 'D', type: 'minor' },
    timeSignature: '3/4',
    tempo: 144,
    melody: [
      '-:8 A4:4',
      'D4:8 E4:2 D4:2', 'F4:8 G4:2 G#4:2', 'A4:8 F4:2 E4:2', 'D4:8 A4:4',
      'D5:8 A4:4', 'C5:8 A4:2 G4:2', 'A4:12', 'A4:4~ -:4 A4:2 A4:2',
      'D5:8 D4:4', 'F4:8 G4:4', 'A4:2 A4:6 F4:2 E4:2', 'D4:8 A4:4',
      'A4:8 A4:4', 'A4:2 A3:6 F4:2 E4:2', 'D4:12', 'D4:8~ -:4',
    ],
    chords: [
      '',
      'Dm:12', 'Dm:12', 'A7:12', 'Dm:12',
      'Dm:12', 'C7:12', 'F:12', 'A7:12',
      'Dm:12', 'Dm:12', 'Dm:12', 'Bb7:12',
      'Dm:12', 'A7:12', 'Dm:12', 'Dm:12',
    ],
  },
  {
    // Traditional shanty. German Wikibooks songbook. D Dorian, so the B is natural
    id: 'drunken-sailor',
    name: 'Drunken Sailor',
    group: 'traditional',
    key: { root: 'D', type: 'minor' },
    timeSignature: '4/4',
    tempo: 108,
    melody: [
      `${SAILOR_A} A4:2 D4:2 F4:2 A4:2`, `${SAILOR_G} G4:2 C4:2 E4:2 G4:2`, `${SAILOR_A} A4:2 B4:2 C5:2 D5:2`, SAILOR_END,
      'A4:4 A4:3 A4:1 A4:2 D4:2 F4:2 A4:2', 'G4:4 G4:3 G4:1 G4:2 C4:2 E4:2 G4:2',
      'A4:4 A4:3 A4:1 A4:2 B4:2 C5:2 D5:2', SAILOR_END,
    ],
    chords: [
      'Dm:8 Dm:8', 'C:8 C:8', 'Dm:8 Dm:8', 'C:8 Dm:8',
      'Dm:8 Dm:8', 'C:8 C:8', 'Dm:8 Dm:8', 'C:8 Dm:8',
    ],
  },
];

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

export function getExampleById(id: string): Song | null {
  const example = EXAMPLE_SONGS.find((song) => song.id === id);
  return example ? buildSong(example) : null;
}
