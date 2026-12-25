/**
 * Songs that come with Harmony
 *
 * Only data, with nothing but types imported, as the link preview function (api/og.ts) reads it
 * too. lib/build-song.ts turns an entry into a playable song.
 *
 * An id is also the song's address, /harmony/songs/<id>/, so don't change one that is live. New
 * songs go in public/sitemap.xml as well (checked by a test).
 *
 * Grooves and the melodies of the chord progressions, apart from the Canon, are original to Fret Atlas. Traditional songs are in the public domain.
 * Don't add melodies that are still in copyright; chord progressions alone are fine.
 *
 * Written one bar per string so they are easy to check and edit:
 *   notes  "E4:4" is E4 for a quarter note, "-:4" a rest, a trailing "~" ties to the note before
 *   chords "Am:8 E7:8" is two chords of a half note each
 * Lengths are in sixteenth notes.
 */

import type { KeyContext } from '../../../shared/types';
import type { TimeSignature } from '../types/song';

export type ExampleGroup = 'groove' | 'traditional' | 'progression';

export const EXAMPLE_GROUPS: ReadonlyArray<{ group: ExampleGroup; title: string }> = [
  { group: 'groove', title: 'Grooves' },
  { group: 'traditional', title: 'Traditional' },
  { group: 'progression', title: 'Chord progressions' },
];

export interface ExampleSong {
  id: string;
  name: string;
  group: ExampleGroup;
  key: KeyContext;
  timeSignature: TimeSignature;
  tempo: number;
  /** What a chord progression is known by, e.g. "ii V I" */
  numerals?: string;
  melody: readonly string[];
  /** One entry per melody bar. Empty for a bar without chords */
  chords: readonly string[];
}

// Repeated bars
const BLUES_LICK = 'E4:4 G4:2 A4:6 C5:4 A4:2 G4:4 A4:2';
const ROCK_HOOK = 'C5:1 C#5:3 A4:4 E5:4 A4:4';
const ROCK_BOOGIE = 'A3:2 C#4:2 E4:2 F#4:2 G4:2 F#4:2 E4:2 C#4:2';
const SURF_RIFF = 'E4:2 E4:2 G4:2 E4:2 B4:4 A4:2 G4:2';
const SURF_RIFF_UP = 'F#4:2 F#4:2 A4:2 F#4:2 D5:4 C5:2 A4:2';
const SAILOR_A = 'A4:2 A4:1 A4:1 A4:2 A4:1 A4:1';
const SAILOR_G = 'G4:2 G4:1 G4:1 G4:2 G4:1 G4:1';
const BLUES_CALL = 'G4:4 Bb4:2 G4:2 E4:4 C4:4';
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
  {
    // English carol, one verse and "Good tidings". Simple chords, not a published arrangement
    id: 'we-wish-you-a-merry-christmas',
    name: 'We Wish You a Merry Christmas',
    group: 'traditional',
    key: { root: 'G', type: 'major' },
    timeSignature: '3/4',
    tempo: 168,
    melody: [
      '-:8 D4:4', 'G4:4 G4:2 A4:2 G4:2 F#4:2',
      'E4:4 E4:4 E4:4', 'A4:4 A4:2 B4:2 A4:2 G4:2',
      'F#4:4 D4:4 D4:4', 'B4:4 B4:2 C5:2 B4:2 A4:2',
      'G4:4 E4:4 D4:2 D4:2', 'E4:4 A4:4 F#4:4',
      'G4:8 D4:4', 'G4:4 G4:4 G4:4',
      'F#4:8 F#4:4', 'G4:4 F#4:4 E4:4',
      'D4:8 A4:4', 'B4:4 A4:4 G4:4',
      'D5:4 D4:4 D4:2 D4:2', 'E4:4 A4:4 F#4:4',
      'G4:8 -:4',
    ],
    chords: [
      '', 'G:12', 'C:12', 'A7:12',
      'D:12', 'B7:12', 'Em:12', 'C:4 D7:8',
      'G:12', 'G:12', 'D:12', 'A7:12',
      'D:12', 'G:12', 'D:12', 'C:4 D7:8',
      'G:12',
    ],
  },
  {
    // One chord to a bar
    id: 'pop-i-v-vi-iv',
    name: 'Pop',
    group: 'progression',
    key: { root: 'C', type: 'major' },
    timeSignature: '4/4',
    tempo: 100,
    numerals: 'I V vi IV',
    melody: [
      'E4:4 G4:4 G4:6 E4:2', 'D4:6 E4:2 D4:8',
      'C4:4 E4:4 A4:6 G4:2', 'F4:4 E4:2 F4:2 A4:8',
      'G4:4 C5:4 C5:6 B4:2', 'B4:6 A4:2 G4:8',
      'A4:4 C5:4 B4:2 A4:2 G4:4', 'F4:4 A4:4 C5:8',
    ],
    chords: [
      'C:16', 'G:16', 'Am:16', 'F:16',
      'C:16', 'G:16', 'Am:16', 'F:16',
    ],
  },
  {
    // All twelve bars: a call and its answer, twice, then the turnaround
    id: 'twelve-bar-blues',
    name: '12-Bar Blues',
    group: 'progression',
    key: { root: 'C', type: 'major' },
    timeSignature: '4/4',
    tempo: 126,
    numerals: 'I7 IV7 V7',
    melody: [
      BLUES_CALL, 'Eb4:1 E4:3 G4:4 -:8',
      BLUES_CALL, 'E4:4 C4:4 -:8',
      'A4:4 C5:2 A4:2 F4:4 C4:4', 'Eb4:4 F4:4 -:8',
      BLUES_CALL, 'E4:4 C4:4 -:8',
      'D4:4 F4:2 G4:2 B4:4 D5:4', 'C5:4 A4:2 F4:2 Eb4:4 F4:4',
      BLUES_CALL, 'C4:8 B3:4 G3:4',
    ],
    chords: [
      'C7:8 C7:8', 'C7:8 C7:8', 'C7:8 C7:8', 'C7:8 C7:8',
      'F7:8 F7:8', 'F7:8 F7:8', 'C7:8 C7:8', 'C7:8 C7:8',
      'G7:8 G7:8', 'F7:8 F7:8', 'C7:8 C7:8', 'C7:8 G7:8',
    ],
  },
  {
    // Doo-wop, so in 12/8. Ends on I
    id: 'fifties-i-vi-iv-v',
    name: '\'50s',
    group: 'progression',
    key: { root: 'C', type: 'major' },
    timeSignature: '12/8',
    tempo: 108,
    numerals: 'I vi IV V',
    melody: [
      'E4:6 G4:4 E4:2 C5:6 -:6', 'C5:6 B4:4 A4:2 E4:12',
      'F4:6 A4:4 F4:2 C5:6 A4:6', 'B4:4 A4:2 G4:6 D4:12',
      'E4:6 G4:4 E4:2 C5:6 E5:6', 'E5:4 D5:2 C5:6 A4:12',
      'A4:4 A4:2 C5:6 A4:4 G4:2 F4:6', 'G4:6 B4:6 D5:12',
      'C5:24',
    ],
    chords: [
      'C:12 C:12', 'Am:12 Am:12', 'F:12 F:12', 'G:12 G:12',
      'C:12 C:12', 'Am:12 Am:12', 'F:12 F:12', 'G:12 G:12',
      'C:24',
    ],
  },
  {
    // Pachelbel: the opening theme, then a later variation. The full eight chords
    id: 'canon',
    name: 'Canon',
    group: 'progression',
    key: { root: 'D', type: 'major' },
    timeSignature: '4/4',
    tempo: 84,
    numerals: 'I V vi iii IV I IV V',
    melody: [
      'F#5:8 E5:8', 'D5:8 C#5:8',
      'B4:8 A4:8', 'B4:8 C#5:8',
      'D4:4 F#4:4 A4:4 G4:4', 'F#4:4 D4:4 F#4:4 E4:4',
      'D4:4 B3:4 D4:4 A4:4', 'G4:4 B4:4 A4:4 G4:4',
      'F#4:16',
    ],
    chords: [
      'D:8 A:8', 'Bm:8 F#m:8', 'G:8 D:8', 'G:8 A:8',
      'D:8 A:8', 'Bm:8 F#m:8', 'G:8 D:8', 'G:8 A:8',
      'D:16',
    ],
  },
  {
    // Leaves the V hanging, to go around again
    id: 'sad-vi-iv-i-v',
    name: 'Sad',
    group: 'progression',
    key: { root: 'C', type: 'major' },
    timeSignature: '4/4',
    tempo: 76,
    numerals: 'vi IV I V',
    melody: [
      'A4:6 B4:2 C5:8', 'C5:4 A4:4 F4:8',
      'G4:6 A4:2 E4:8', 'D4:4 E4:2 D4:2 B3:8',
      'A4:6 B4:2 C5:4 E5:4', 'D5:2 C5:6 A4:8',
      'G4:4 C5:4 B4:2 C5:2 G4:4', 'B4:2 G4:6 D4:8',
    ],
    chords: [
      'Am:16', 'F:16', 'C:16', 'G:16',
      'Am:16', 'F:16', 'C:16', 'G:16',
    ],
  },
  {
    // The 7th of each chord falls a step to the 3rd of the next: C to B, F to E
    id: 'jazz-ii-v-i',
    name: 'Jazz ii-V-I',
    group: 'progression',
    key: { root: 'C', type: 'major' },
    timeSignature: '4/4',
    tempo: 132,
    numerals: 'ii7 V7 Imaj7',
    melody: [
      '-:2 D4:2 F4:2 A4:2 C5:4 A4:4', 'B4:4 D5:2 B4:2 G4:4 F4:4',
      'E4:6 G4:2 B4:8', 'G4:4 E4:2 D4:2 E4:4 -:4',
      '-:2 A4:2 C5:2 E5:2 D5:4 C5:4', 'B4:2 Ab4:2 G4:2 F4:2 D4:4 F4:4',
      'E4:4 G4:2 B4:2 A4:4 G4:4', 'E4:12 -:4',
    ],
    chords: [
      'Dm7:16', 'G7:16', 'Cmaj7:16', 'Cmaj7:16',
      'Dm7:16', 'G7:16', 'Cmaj7:16', 'Cmaj7:16',
    ],
  },
  {
    // The last chord is major, with the G# that makes it sound Spanish
    id: 'andalusian',
    name: 'Andalusian',
    group: 'progression',
    key: { root: 'A', type: 'minor' },
    timeSignature: '4/4',
    tempo: 112,
    numerals: 'i VII VI V',
    melody: [
      'A4:4 C5:2 B4:2 A4:4 E4:4', 'B4:4 D5:2 C5:2 B4:4 G4:4',
      'A4:4 C5:2 B4:2 A4:4 F4:4', 'G#4:8 E4:8',
      'E5:4 D5:2 C5:2 A4:8', 'D5:4 C5:2 B4:2 G4:8',
      'C5:4 B4:2 A4:2 F4:8', 'E4:2 F4:2 G#4:4 B4:8',
    ],
    chords: [
      'Am:8 Am:8', 'G:8 G:8', 'F:8 F:8', 'E:8 E:8',
      'Am:8 Am:8', 'G:8 G:8', 'F:8 F:8', 'E:8 E:8',
    ],
  },
  {
    // The same chords as Pop, twice as fast
    id: 'axis-i-v-vi-iv',
    name: 'Axis',
    group: 'progression',
    key: { root: 'C', type: 'major' },
    timeSignature: '4/4',
    tempo: 120,
    numerals: 'I V vi IV',
    melody: [
      'G4:2 G4:2 E4:2 G4:2 D4:2 G4:4 D4:2', 'C5:2 C5:2 B4:2 A4:2 A4:4 F4:4',
      'G4:2 G4:2 E4:2 G4:2 B4:4 D5:4', 'C5:6 A4:2 A4:8',
      'E5:4 C5:4 D5:4 B4:4', 'C5:4 E5:4 C5:2 A4:2 F4:4',
      'G4:2 C5:2 E5:4 D5:2 B4:2 G4:4', 'A4:4 C5:4 C5:8',
    ],
    chords: [
      'C:8 G:8', 'Am:8 F:8', 'C:8 G:8', 'Am:8 F:8',
      'C:8 G:8', 'Am:8 F:8', 'C:8 G:8', 'Am:8 F:8',
    ],
  },
  {
    // Ends on I
    id: 'country-i-iv-v',
    name: 'Country',
    group: 'progression',
    key: { root: 'C', type: 'major' },
    timeSignature: '4/4',
    tempo: 116,
    numerals: 'I IV V V',
    melody: [
      'E4:2 E4:2 G4:4 E4:2 D4:2 C4:4', 'A4:4 A4:2 C5:2 A4:4 F4:4',
      'G4:2 G4:2 B4:4 A4:2 G4:2 D4:4', 'D4:4 E4:2 F4:2 G4:8',
      'E4:2 E4:2 G4:4 C5:2 B4:2 G4:4', 'A4:2 C5:6 A4:8',
      'B4:4 A4:2 G4:2 D4:4 E4:4', 'G4:4 F4:4 D4:4 B3:4',
      'C4:16',
    ],
    chords: [
      'C:8 C:8', 'F:8 F:8', 'G:8 G:8', 'G:8 G:8',
      'C:8 C:8', 'F:8 F:8', 'G:8 G:8', 'G:8 G:8',
      'C:16',
    ],
  },
  {
    // The one from Japanese pop
    id: 'royal-road',
    name: 'Royal Road',
    group: 'progression',
    key: { root: 'C', type: 'major' },
    timeSignature: '4/4',
    tempo: 96,
    numerals: 'IVmaj7 V7 iii7 vi',
    melody: [
      'A4:4 C5:4 E5:6 C5:2', 'D5:6 B4:2 G4:8',
      'G4:4 B4:4 D5:6 B4:2', 'C5:6 B4:2 A4:8',
      'A4:2 C5:2 E5:4 E5:4 C5:4', 'D5:4 F5:4 D5:4 B4:4',
      'G4:4 B4:4 E5:4 D5:4', 'C5:4 B4:4 A4:8',
    ],
    chords: [
      'Fmaj7:16', 'G7:16', 'Em7:16', 'Am:16',
      'Fmaj7:16', 'G7:16', 'Em7:16', 'Am:16',
    ],
  },
];
