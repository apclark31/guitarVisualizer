import { Note } from '@tonaljs/tonal';
import { describe, expect, it } from 'vitest';
import { FRET_COUNT, STANDARD_TUNING } from '../../../shared/config/constants';
import { buildSong, getExampleById, getExamplePath, getSharePath } from '../lib/build-song';
import { getBarLength, getNotePosition, getSongLength, getTimedMelody } from '../lib/song-timeline';
import { getChordFrets, getChordVoicings } from '../store/useSongStore';
import sitemap from '../../../../public/sitemap.xml?raw';
import { EXAMPLE_SONGS } from './example-songs';

const barTotal = (bar: string) =>
  bar.split(' ').filter(Boolean).reduce((sum, token) => sum + parseInt(token.split(':')[1], 10), 0);

describe.each(EXAMPLE_SONGS.map((example) => ({ name: example.name, example })))('$name', ({ example }) => {
  const song = buildSong(example);
  const barLength = getBarLength(example.timeSignature);

  it('fills every bar exactly', () => {
    expect(example.melody.map(barTotal)).toEqual(example.melody.map(() => barLength));
    expect(example.chords).toHaveLength(example.melody.length);
    expect(example.chords.filter(Boolean).map(barTotal)).toEqual(example.chords.filter(Boolean).map(() => barLength));
    expect(getSongLength(song)).toBe(example.melody.length * barLength);
  });

  it('only uses notes the guitar can play', () => {
    for (const { midi } of song.melody) {
      expect(midi).not.toBeUndefined();
      if (midi !== null) expect(getNotePosition(midi, STANDARD_TUNING, getChordFrets(null, STANDARD_TUNING), FRET_COUNT)).not.toBeNull();
    }
  });

  it('has a voicing for every chord', () => {
    for (const chord of song.chords) {
      expect(getChordVoicings(chord, STANDARD_TUNING).length, `${chord.root} ${chord.quality}`).toBeGreaterThan(0);
    }
  });

  it('only marks a tie on a repeated note', () => {
    song.melody.forEach((note, i) => {
      if (note.isTied) expect(song.melody[i - 1].midi).toBe(note.midi);
    });
  });
});

const PROGRESSIONS = EXAMPLE_SONGS.filter((song) => song.group === 'progression');

describe.each(PROGRESSIONS.map((example) => ({ name: example.name, example })))('melody of $name', ({ example }) => {
  it('rests on notes of the chord at least half the time', () => {
    const song = buildSong(example);
    const notes = getTimedMelody(song.melody);
    // Chords repeat within a bar, so take each stretch of the same chord as one
    const stretches = song.chords.reduce<{ start: number; end: number; chord: (typeof song.chords)[number] }[]>((all, chord) => {
      const last = all.at(-1);
      if (last && last.chord.root === chord.root && last.chord.quality === chord.quality) last.end = chord.start + chord.length;
      else all.push({ start: chord.start, end: chord.start + chord.length, chord });
      return all;
    }, []);
    for (const { start, end, chord } of stretches) {
      const frets = getChordFrets(chord, STANDARD_TUNING);
      const chordChromas = STANDARD_TUNING.flatMap((open, i) => {
        const fret = frets[i as keyof typeof frets];
        return fret === null ? [] : ((Note.midi(open) ?? 0) + fret) % 12;
      });
      let inChord = 0;
      let total = 0;
      for (const { note, start: at } of notes) {
        const overlap = Math.min(end, at + note.length) - Math.max(start, at);
        if (note.midi === null || overlap <= 0) continue;
        total += overlap;
        if (chordChromas.includes(note.midi % 12)) inChord += overlap;
      }
      expect(inChord / total, `${chord.root} ${chord.quality} at ${start}`).toBeGreaterThanOrEqual(0.5);
    }
  });

  it.each(['C', 'F#', 'Bb'])('can be played in %s', (root) => {
    const song = getExampleById(example.id, { root, type: example.key.type })!;
    for (const { midi } of song.melody) {
      if (midi !== null) expect(getNotePosition(midi, STANDARD_TUNING, getChordFrets(null, STANDARD_TUNING), FRET_COUNT)).not.toBeNull();
    }
  });
});

describe('addresses', () => {
  it('are unique, safe in a link, and listed for search engines', () => {
    expect(new Set(EXAMPLE_SONGS.map((s) => s.id)).size).toBe(EXAMPLE_SONGS.length);
    for (const { id } of EXAMPLE_SONGS) {
      expect(id).toMatch(/^[a-z0-9-]+$/);
      expect(sitemap).toContain(`<loc>https://fretatlas.com/harmony/songs/${id}/</loc>`);
    }
  });

  it('only name the key when it is not the song\'s own', () => {
    expect(getExamplePath('canon', { root: 'D', type: 'major' })).toBe('/harmony/songs/canon/');
    expect(getExamplePath('canon', { root: 'Bb', type: 'major' })).toBe('/harmony/songs/canon/?k=Bbmaj');
  });

  it('open a minor song in the relative of a major key', () => {
    expect(getExampleById('andalusian', { root: 'G', type: 'major' })?.key).toEqual({ root: 'E', type: 'minor' });
    expect(getExampleById('jazz-ii-v-i', { root: 'Eb', type: 'minor' })?.key).toEqual({ root: 'F#', type: 'major' });
  });

  it('are shared for a song as it came, and the whole song once it is changed', () => {
    const song = getExampleById('canon', { root: 'G', type: 'major' })!;
    expect(getSharePath(song)).toBe('/harmony/songs/canon/?k=Gmaj');
    expect(getSharePath({ ...song, tempo: 90 })).toMatch(/^\/harmony\/\?k=Gmaj&.*&m=/);
  });
});
