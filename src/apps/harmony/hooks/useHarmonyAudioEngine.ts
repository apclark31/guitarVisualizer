/**
 * useHarmonyAudioEngine - Playback for all of Harmony
 *
 * Wraps useSamplerEngine:
 * - playSong: plays a song, both lanes or either one
 * - playNote / playNotes: previews for the Library panels
 * - stopProgression: stops playback
 */

import { useCallback, useEffect, useRef } from 'react';
import { useSamplerEngine } from '../../../shared/hooks/useSamplerEngine';
import { useSharedStore } from '../../../shared/store';
import { PLAYBACK_TIMING } from '../../../shared/config/constants';
import { Note } from '@tonaljs/tonal';
import type { StringIndex } from '../../../shared/types';
import type { Lane, Song } from '../types/song';
import { SONG_PLAYBACK } from '../config/constants';
import { getSecondsPerSixteenth, getSongEvents, getSongLength } from '../lib/song-timeline';
import { getChordFrets } from '../store/useSongStore';

/** Get note name at a string/fret position */
function getNoteAtPosition(stringIndex: number, fret: number, tuning: readonly string[]): string {
  const openMidi = Note.midi(tuning[stringIndex]);
  if (openMidi === null) return '';
  return Note.fromMidi(openMidi + fret);
}

export function useHarmonyAudioEngine() {
  const { samplerRef, isLoaded, playNote, stopAll, startAudio } = useSamplerEngine();
  const stopSongRef = useRef<(() => void) | null>(null);

  /** Strum an array of notes, low to high */
  const playNotes = useCallback(async (notes: string[]) => {
    await startAudio();
    if (!samplerRef.current || !isLoaded || notes.length === 0) return;

    const now = samplerRef.current.now();
    samplerRef.current.releaseAll();

    notes.forEach((note, index) => {
      samplerRef.current?.triggerAttackRelease(
        note,
        PLAYBACK_TIMING.NOTE_DURATION,
        now + index * PLAYBACK_TIMING.STRUM_DELAY
      );
    });
  }, [isLoaded, startAudio, samplerRef]);

  /** Stop all playback */
  const stopProgression = useCallback(() => {
    stopSongRef.current?.();
    stopSongRef.current = null;
    stopAll();
  }, [stopAll]);

  /**
   * Play a song. Notes are queued on the audio clock a little ahead of time, which
   * keeps the rhythm steady when the screen is busy.
   */
  const playSong = useCallback(async (
    song: Song,
    /** Called every frame with the position in sixteenth notes */
    onPosition: (position: number) => void,
    onComplete: () => void,
    /** Asked for every sound, so muting works while playing */
    isMuted: (lane: Lane) => boolean,
  ) => {
    await startAudio();
    const sampler = samplerRef.current;
    if (!sampler || !isLoaded) {
      onComplete();
      return;
    }
    stopProgression();

    const { tuning } = useSharedStore.getState();
    const events = getSongEvents(song);
    const secondsPerStep = getSecondsPerSixteenth(song.tempo);
    const songLength = getSongLength(song);
    // Chords on their own ring at full volume. Under a melody they stay back
    const chordStyle = song.melody.length ? SONG_PLAYBACK.CHORDS_UNDER_MELODY : SONG_PLAYBACK.CHORDS_ALONE;
    const startTime = sampler.now() + SONG_PLAYBACK.LEAD_IN;
    let nextEvent = 0;
    let frame = 0;

    const queueEvents = () => {
      const horizon = sampler.now() + SONG_PLAYBACK.LOOK_AHEAD;
      while (nextEvent < events.length) {
        const event = events[nextEvent];
        const time = startTime + event.start * secondsPerStep;
        if (time > horizon) return;
        nextEvent += 1;
        if (isMuted(event.type === 'note' ? 'melody' : 'chords')) continue;
        const duration = event.length * secondsPerStep;

        if (event.type === 'note') {
          sampler.triggerAttackRelease(Note.fromMidi(event.midi), duration, time, SONG_PLAYBACK.MELODY_VELOCITY);
          continue;
        }
        const frets = getChordFrets(event.chord, tuning);
        const melodyNote = events.find((e) => e.type === 'note' && e.start === event.start);
        tuning
          .map((_, i) => {
            const fret = frets[i as StringIndex];
            return fret === null ? '' : getNoteAtPosition(i, fret, tuning);
          })
          // The melody already plays this pitch
          .filter((note) => note && !(melodyNote?.type === 'note' && !isMuted('melody') && Note.midi(note) === melodyNote.midi))
          .forEach((note, i) => {
            sampler.triggerAttackRelease(
              note, Math.min(duration, chordStyle.MAX_DURATION), time + i * chordStyle.STRUM_DELAY, chordStyle.VELOCITY
            );
          });
      }
    };

    const interval = setInterval(queueEvents, SONG_PLAYBACK.QUEUE_INTERVAL_MS);
    stopSongRef.current = () => {
      clearInterval(interval);
      cancelAnimationFrame(frame);
    };

    const tick = () => {
      const position = (sampler.immediate() - startTime) / secondsPerStep;
      if (position >= songLength) {
        stopSongRef.current?.();
        stopSongRef.current = null;
        onComplete();
        return;
      }
      onPosition(Math.max(0, position));
      frame = requestAnimationFrame(tick);
    };
    queueEvents();
    tick();
  }, [isLoaded, startAudio, samplerRef, stopProgression]);

  // Leaving Harmony mid-song must not keep queueing notes
  useEffect(() => () => stopSongRef.current?.(), []);

  return {
    playSong,
    isLoaded,
    startAudio,
    playNote,
    playNotes,
    stopProgression,
  };
}
