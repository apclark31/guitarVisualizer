/**
 * useHarmonyAudioEngine - Sequential chord progression playback
 *
 * Wraps useSamplerEngine with progression-specific playback:
 * - playProgression: plays chords sequentially with tempo control
 * - playChord: plays a single chord (for preview)
 * - playSong: plays an Explorer song, melody over chords
 * - playNote / playNotes: previews for the Library panels
 * - stopProgression: stops playback and clears timers
 */

import { useCallback, useEffect, useRef } from 'react';
import { useSamplerEngine } from '../../../shared/hooks/useSamplerEngine';
import { useSharedStore } from '../../../shared/store';
import { getVoicingsForChord } from '../../chords/lib/chord-data';
import { PLAYBACK_TIMING } from '../../../shared/config/constants';
import { Note } from '@tonaljs/tonal';
import type { StringIndex } from '../../../shared/types';
import type { ProgressionChord } from '../types';
import type { Song } from '../types/song';
import { SONG_PLAYBACK } from '../config/constants';
import { getSecondsPerSixteenth, getSongEvents, getSongLength } from '../lib/song-timeline';
import { getChordFrets } from '../store/useExplorerStore';

/** Get note name at a string/fret position */
function getNoteAtPosition(stringIndex: number, fret: number, tuning: readonly string[]): string {
  const openMidi = Note.midi(tuning[stringIndex]);
  if (openMidi === null) return '';
  return Note.fromMidi(openMidi + fret);
}

/** Get playable notes from a chord's voicing */
function getNotesForChord(chord: ProgressionChord): string[] {
  const { tuning } = useSharedStore.getState();
  const voicings = getVoicingsForChord(chord.root, chord.quality, 12, 'all', tuning);
  const voicing = voicings[chord.voicingIndex] ?? voicings[0];
  if (!voicing) return [];

  const notes: string[] = [];
  for (let i = 0; i < 6; i++) {
    const fret = voicing.frets[i];
    if (fret !== null) {
      const note = getNoteAtPosition(i, fret, tuning);
      if (note) notes.push(note);
    }
  }
  return notes;
}

export function useHarmonyAudioEngine() {
  const { samplerRef, isLoaded, playNote, stopAll, startAudio } = useSamplerEngine();
  const timersRef = useRef<ReturnType<typeof setTimeout>[]>([]);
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

  /** Play a single chord as a strum */
  const playChord = useCallback(
    (chord: ProgressionChord) => playNotes(getNotesForChord(chord)),
    [playNotes]
  );

  /** Stop all playback and clear timers */
  const stopProgression = useCallback(() => {
    timersRef.current.forEach(clearTimeout);
    timersRef.current = [];
    stopSongRef.current?.();
    stopSongRef.current = null;
    stopAll();
  }, [stopAll]);

  /** Play full progression sequentially */
  const playProgression = useCallback(async (
    chords: ProgressionChord[],
    tempo: number,
    onChordStart: (chordId: string) => void,
    onComplete: () => void,
  ) => {
    await startAudio();
    if (!samplerRef.current || !isLoaded || chords.length === 0) {
      onComplete();
      return;
    }

    // Clear any existing timers
    stopProgression();

    // 4 beats per chord at the given BPM
    const msPerChord = (60 / tempo) * 4 * 1000;

    chords.forEach((chord, i) => {
      const timer = setTimeout(() => {
        onChordStart(chord.id);

        const notes = getNotesForChord(chord);
        if (notes.length === 0 || !samplerRef.current) return;

        const now = samplerRef.current.now();
        samplerRef.current.releaseAll();

        // Strum each chord
        notes.forEach((note, noteIdx) => {
          samplerRef.current?.triggerAttackRelease(
            note,
            PLAYBACK_TIMING.NOTE_DURATION,
            now + noteIdx * PLAYBACK_TIMING.STRUM_DELAY
          );
        });
      }, i * msPerChord);

      timersRef.current.push(timer);
    });

    // Complete callback after last chord finishes
    const totalMs = chords.length * msPerChord;
    const completeTimer = setTimeout(onComplete, totalMs);
    timersRef.current.push(completeTimer);
  }, [isLoaded, startAudio, samplerRef, stopProgression]);

  /**
   * Play a song. Notes are queued on the audio clock a little ahead of time, which
   * keeps the rhythm steady when the screen is busy.
   */
  const playSong = useCallback(async (
    song: Song,
    /** Called every frame with the position in sixteenth notes */
    onPosition: (position: number) => void,
    onComplete: () => void,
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
          .filter((note) => note && !(melodyNote?.type === 'note' && Note.midi(note) === melodyNote.midi))
          .forEach((note, i) => {
            sampler.triggerAttackRelease(
              note, duration, time + i * SONG_PLAYBACK.STRUM_DELAY, SONG_PLAYBACK.CHORD_VELOCITY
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
    playChord,
    playProgression,
    stopProgression,
  };
}
