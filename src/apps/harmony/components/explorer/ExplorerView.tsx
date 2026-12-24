/**
 * ExplorerView - Harmony's melody-first view
 *
 * Same skeleton as the Progression view: header zone, neck, play row, position
 * nav, controls. Audio comes in as props, since Harmony has a single engine.
 */

import { useEffect, useMemo, useRef } from 'react';
import { Note } from '@tonaljs/tonal';
import { Fretboard } from '../../../../shared/components/Fretboard';
import { LibrarySheet, LibrarySheetProvider } from '../../../../shared/components/LibrarySheet';
import type { LibraryTab } from '../../../../shared/components/LibrarySheet';
import { TuningPanel } from '../../../../shared/components/LibrarySheet/panels/TuningPanel';
import { PositionNav } from '../../../../shared/components/PositionNav/PositionNav';
import { FRET_COUNT } from '../../../../shared/config/constants';
import { COLORS } from '../../../../shared/config/theme';
import { useSharedStore } from '../../../../shared/store';
import type { HighlightedNote } from '../../../../shared/types';
import type { useHarmonyAudioEngine } from '../../hooks/useHarmonyAudioEngine';
import { getChordAt, getNoteAt, getNotePosition, getTimedMelody } from '../../lib/song-timeline';
import { getChordFrets, getChordVoicings, useExplorerStore } from '../../store/useExplorerStore';
import { HarmonyTitle } from '../controls/HarmonyTitle';
import { TempoControl } from '../controls/TempoControl';
import { MelodiesPanel } from '../library/MelodiesPanel';
import { SongTimeline } from './SongTimeline';
import type { SongTimelineHandle } from './SongTimeline';
import styles from '../../HarmonyContent.module.css';

interface ExplorerViewProps {
  audio: ReturnType<typeof useHarmonyAudioEngine>;
}

export function ExplorerView({ audio }: ExplorerViewProps) {
  const { isLoaded, playNote, playNotes, playSong, stopProgression } = audio;
  const timelineRef = useRef<SongTimelineHandle>(null);

  const tuning = useSharedStore((state) => state.tuning);
  const setTuning = useSharedStore((state) => state.setTuning);
  const openLibrary = useSharedStore((state) => state.openLibrary);

  const { song, selectedNoteId, selectedChordId, isPlaying, select, setPlaying, setTempo, setVoicingIndex } =
    useExplorerStore();

  const selectedChord = song?.chords.find((c) => c.id === selectedChordId) ?? null;
  const selectedNote = song?.melody.find((n) => n.id === selectedNoteId) ?? null;

  const chordRoot = selectedChord?.root;
  const chordQuality = selectedChord?.quality;
  const voicingCount = useMemo(
    () => (chordRoot && chordQuality ? getChordVoicings({ root: chordRoot, quality: chordQuality }, tuning).length : 0),
    [chordRoot, chordQuality, tuning]
  );
  const frets = useMemo(() => getChordFrets(selectedChord, tuning), [selectedChord, tuning]);

  // The melody note: a ring when the chord already has it, otherwise its own dot
  const melodyMidi = selectedNote?.midi ?? null;
  const melodyPosition = useMemo(
    () => (melodyMidi === null ? null : getNotePosition(melodyMidi, tuning, frets, FRET_COUNT)),
    [melodyMidi, tuning, frets]
  );
  const melodyDot = useMemo<HighlightedNote[]>(() => {
    if (!melodyPosition || melodyMidi === null || frets[melodyPosition.stringIndex] === melodyPosition.fret) return [];
    return [{ ...melodyPosition, note: Note.pitchClass(Note.fromMidiSharps(melodyMidi)), color: COLORS.ui.primary }];
  }, [melodyPosition, melodyMidi, frets]);

  const stop = () => {
    stopProgression();
    setPlaying(false);
    timelineRef.current?.setPosition(null);
  };

  // Stop when the view closes or another song opens
  const songId = song?.id;
  useEffect(() => {
    const timeline = timelineRef.current;
    return () => {
      stopProgression();
      timeline?.setPosition(null);
    };
  }, [songId, stopProgression]);

  const handlePlayStop = () => {
    if (isPlaying) {
      stop();
      return;
    }
    if (!song) return;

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
      stop
    );
  };

  const playChordFrets = (chordFrets: typeof frets) => {
    const notes = tuning.flatMap((open, i) => {
      const fret = chordFrets[i as keyof typeof chordFrets];
      const midi = Note.midi(open);
      return fret === null || midi === null ? [] : [Note.fromMidi(midi + fret)];
    });
    playNotes(notes);
  };

  const handleSelectNote = (noteId: string) => {
    if (!song) return;
    if (isPlaying) stop();
    const timed = getTimedMelody(song.melody).find(({ note }) => note.id === noteId);
    if (!timed) return;
    select(noteId, getChordAt(song.chords, timed.start)?.id ?? null);
    if (timed.note.midi !== null) playNote(Note.fromMidi(timed.note.midi));
  };

  const handleSelectChord = (chordId: string) => {
    if (!song) return;
    if (isPlaying) stop();
    const chord = song.chords.find((c) => c.id === chordId);
    if (!chord) return;
    select(getNoteAt(song.melody, chord.start)?.id ?? null, chordId);
    playChordFrets(getChordFrets(chord, tuning));
  };

  const handleVoicing = (step: number) => {
    if (!selectedChord || voicingCount < 2) return;
    if (isPlaying) stop();
    const voicingIndex = (selectedChord.voicingIndex + step + voicingCount) % voicingCount;
    setVoicingIndex(selectedChord.id, voicingIndex);
    playChordFrets(getChordFrets({ ...selectedChord, voicingIndex }, tuning));
  };

  const tabs: LibraryTab[] = [
    { id: 'melodies', label: 'Melodies', render: () => <MelodiesPanel /> },
    { id: 'tuning', label: 'Tuning', render: () => <TuningPanel onSelectTuning={setTuning} /> },
  ];

  return (
    <div className={styles.harmonyLayout}>
      <div className={styles.headerZone}>
        <HarmonyTitle
          keyContext={song?.key ?? null}
          name={song?.name ?? null}
          emptyLabel="Explorer"
          onOpen={() => openLibrary('melodies')}
        />
        {song ? (
          <SongTimeline
            ref={timelineRef}
            song={song}
            selectedNoteId={selectedNoteId}
            selectedChordId={selectedChordId}
            isPlaying={isPlaying}
            onSelectNote={handleSelectNote}
            onSelectChord={handleSelectChord}
          />
        ) : (
          <div className={styles.emptyHint}>Hear how a melody and its chords fit together</div>
        )}
      </div>

      <div className={styles.fretboardSection}>
        {!song && (
          <div className={styles.fretboardOverlay}>
            <p className={styles.fretboardOverlayText}>Start with a melody</p>
            <button className={styles.fretboardOverlayBtn} onClick={() => openLibrary('melodies')}>
              Try an example
            </button>
          </div>
        )}
        <Fretboard
          guitarStringState={frets}
          tuning={tuning}
          displayMode="notes"
          rootNote={selectedChord?.root ?? null}
          highlightedNotes={melodyDot}
          activeNotePosition={melodyPosition}
          interactive={false}
        />
      </div>

      <div className={styles.buttonsRow}>
        <button
          className={`${styles.playButton} ${isPlaying ? styles.playing : ''}`}
          onClick={handlePlayStop}
          disabled={!song}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            {isPlaying ? <path d="M6 4h4v16H6zM14 4h4v16h-4z" /> : <path d="M8 5v14l11-7z" />}
          </svg>
          {isPlaying ? 'Stop' : 'Play'}
        </button>
        {/* Links can't carry a melody yet */}
        <button className={styles.shareButton} disabled>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8" />
            <polyline points="16 6 12 2 8 6" />
            <line x1="12" y1="2" x2="12" y2="15" />
          </svg>
          Share
        </button>
      </div>

      <PositionNav
        label={selectedChord && voicingCount ? `${selectedChord.voicingIndex + 1} of ${voicingCount}` : 'Position'}
        onPrev={() => handleVoicing(-1)}
        onNext={() => handleVoicing(1)}
        prevDisabled={voicingCount < 2}
        nextDisabled={voicingCount < 2}
        inactive={!selectedChord}
      />

      {song && (
        <div className={styles.controls}>
          <TempoControl
            tempo={song.tempo}
            onTempoChange={(tempo) => {
              if (isPlaying) stop();
              setTempo(tempo);
            }}
          />
        </div>
      )}

      <LibrarySheetProvider playNote={playNote} isAudioLoaded={isLoaded}>
        <LibrarySheet tabs={tabs} />
      </LibrarySheetProvider>
    </div>
  );
}
