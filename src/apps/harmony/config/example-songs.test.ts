import { describe, expect, it } from 'vitest';
import { FRET_COUNT, STANDARD_TUNING } from '../../../shared/config/constants';
import { getBarLength, getNotePosition, getSongLength } from '../lib/song-timeline';
import { getChordFrets, getChordVoicings } from '../store/useExplorerStore';
import { buildSong, EXAMPLE_SONGS } from './example-songs';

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
