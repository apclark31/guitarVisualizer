/**
 * useSongPlayer - Play and stop the open song, with the neck and timeline following along
 */

import { useCallback, useEffect, useRef } from 'react';
import type { RefObject } from 'react';
import type { SongTimelineHandle } from '../components/song/SongTimeline';
import { getChordAt, getNoteAt } from '../lib/song-timeline';
import { useSongStore } from '../store/useSongStore';
import type { Selection } from '../store/useSongStore';
import type { useHarmonyAudioEngine } from './useHarmonyAudioEngine';

type Audio = ReturnType<typeof useHarmonyAudioEngine>;

export function useSongPlayer({ playSong, stopProgression }: Audio, timelineRef: RefObject<SongTimelineHandle | null>) {
  /** What was selected before playing, to go back to afterwards */
  const returnToRef = useRef<Selection | null>(null);
  const openCount = useSongStore((state) => state.openCount);

  const stop = useCallback(() => {
    const { isPlaying, setPlaying, restoreSelection } = useSongStore.getState();
    if (!isPlaying) return;
    stopProgression();
    setPlaying(false);
    timelineRef.current?.setPosition(null);
    if (returnToRef.current) restoreSelection(returnToRef.current);
    returnToRef.current = null;
  }, [stopProgression, timelineRef]);

  // Stop when Harmony closes or another song opens. What was selected belongs to the old song
  useEffect(() => {
    const timeline = timelineRef.current;
    return () => {
      returnToRef.current = null;
      stopProgression();
      useSongStore.getState().setPlaying(false);
      timeline?.setPosition(null);
    };
  }, [openCount, stopProgression, timelineRef]);

  const togglePlay = () => {
    const state = useSongStore.getState();
    const { song, isPlaying, setPlaying, select } = state;
    if (isPlaying) {
      stop();
      return;
    }
    if (!song) return;

    returnToRef.current = state;
    setPlaying(true);
    let lastNoteId: string | null | undefined;
    let lastChordId: string | null | undefined;
    playSong(
      song,
      (position) => {
        timelineRef.current?.setPosition(position);
        const noteId = getNoteAt(song.melody, position)?.id ?? null;
        const chordId = getChordAt(song.chords, position)?.id ?? null;
        if (noteId === lastNoteId && chordId === lastChordId) return;
        lastNoteId = noteId;
        lastChordId = chordId;
        select(noteId, chordId);
      },
      stop,
      (lane) => useSongStore.getState().lanes[lane].isMuted
    );
  };

  return { stop, togglePlay };
}
