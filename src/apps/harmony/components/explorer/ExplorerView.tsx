/**
 * ExplorerView - Harmony's melody-first view
 *
 * Same skeleton as the Progression view: header zone, neck, play row, position
 * nav, controls. Audio comes in as props, since Harmony has a single engine.
 */

import { useCallback, useEffect, useMemo, useRef } from 'react';
import { Note } from '@tonaljs/tonal';
import { Fretboard } from '../../../../shared/components/Fretboard';
import { LibrarySheet, LibrarySheetProvider } from '../../../../shared/components/LibrarySheet';
import { PositionNav } from '../../../../shared/components/PositionNav/PositionNav';
import { FRET_COUNT } from '../../../../shared/config/constants';
import { COLORS } from '../../../../shared/config/theme';
import { useSharedStore } from '../../../../shared/store';
import { useIsMobile } from '../../../../shared/hooks/useIsMobile';
import type { GuitarStringState, HighlightedNote, StringIndex } from '../../../../shared/types';
import { DEFAULT_NOTE_LENGTH, DOUBLE_TAP_MS } from '../../config/constants';
import type { useHarmonyAudioEngine } from '../../hooks/useHarmonyAudioEngine';
import {
  deleteNote, getKeyChromas, getTieIndex, makeRest, repeatNote, setLength, setPitch, stepPitch, toggleTie,
} from '../../lib/melody-edit';
import type { MelodyEdit } from '../../lib/melody-edit';
import { getNoteName } from '../../lib/note-names';
import { getScaleOverlay } from '../../lib/scale-overlay';
import {
  getBarLength, getBeatLength, getChordAt, getNoteAt, getNotePosition, getNoteSpots, getTimedMelody,
} from '../../lib/song-timeline';
import { getChordFrets, getChordVoicings, useExplorerStore } from '../../store/useExplorerStore';
import { useHarmonyStore } from '../../store/useHarmonyStore';
import type { MelodyNote, NeckPosition } from '../../types/song';
import { HarmonyTitle } from '../controls/HarmonyTitle';
import { TempoControl } from '../controls/TempoControl';
import { TimeSignatureControl } from '../controls/TimeSignatureControl';
import { useExplorerLibraryTabs } from '../library/useHarmonyLibraryTabs';
import { EditorSheet } from './EditorSheet';
import { MelodyEditor } from './MelodyEditor';
import { SongTimeline } from './SongTimeline';
import type { SongTimelineHandle } from './SongTimeline';
import styles from '../../HarmonyContent.module.css';
import explorer from './ExplorerView.module.css';

const EMPTY_NECK: GuitarStringState = { 0: null, 1: null, 2: null, 3: null, 4: null, 5: null };
const KEY_NOTE_COLOR = '#857e7a';

const isSamePlace = (a: NeckPosition | null, b: NeckPosition | null) =>
  a?.stringIndex === b?.stringIndex && a?.fret === b?.fret;

interface ExplorerViewProps {
  audio: ReturnType<typeof useHarmonyAudioEngine>;
}

export function ExplorerView({ audio }: ExplorerViewProps) {
  const { isLoaded, playNote, playNotes, playSong, stopProgression } = audio;
  const timelineRef = useRef<SongTimelineHandle>(null);
  const neckRef = useRef<HTMLDivElement>(null);
  const isMobile = useIsMobile();

  const tuning = useSharedStore((state) => state.tuning);
  const setTuning = useSharedStore((state) => state.setTuning);
  const openLibrary = useSharedStore((state) => state.openLibrary);
  const setKeyContext = useSharedStore((state) => state.setKeyContext);
  const scaleOverlay = useHarmonyStore((state) => state.scaleOverlay);

  const {
    song, selectedNoteId, slot, selectedChordId, isPlaying, focus, isEditorOpen, candidate, openCount, undoStack, canSave,
    select, setPlaying, setTempo, setTimeSignature, setVoicingIndex, setKey, setFocus, setEditorOpen, setCandidate,
    editMelody, fillSlot, openSlot, setSlotLength, undo,
  } = useExplorerStore();

  // Harmony has one key: opening a song brings its key along
  const songRoot = song?.key.root;
  const songType = song?.key.type;
  useEffect(() => {
    if (songRoot && songType) setKeyContext({ root: songRoot, type: songType });
  }, [songRoot, songType, openCount, setKeyContext]);

  /** The neck shows the key's notes to pick from, instead of the chord */
  const isEditing = song !== null && !isPlaying && (isMobile ? isEditorOpen : focus === 'melody');

  const selectedChord = song?.chords.find((c) => c.id === selectedChordId) ?? null;
  const selectedIndex = song?.melody.findIndex((n) => n.id === selectedNoteId) ?? -1;
  const selectedNote = song?.melody[selectedIndex] ?? null;

  const chordRoot = selectedChord?.root;
  const chordQuality = selectedChord?.quality;
  const voicingCount = useMemo(
    () => (chordRoot && chordQuality ? getChordVoicings({ root: chordRoot, quality: chordQuality }, tuning).length : 0),
    [chordRoot, chordQuality, tuning]
  );
  const frets = useMemo(() => getChordFrets(selectedChord, tuning), [selectedChord, tuning]);

  const shownFrets = isEditing ? EMPTY_NECK : frets;
  const melodyMidi = selectedNote?.midi ?? null;
  const chosenPosition = selectedNote?.position;
  const melodyPosition = useMemo(
    () => (melodyMidi === null ? null : getNotePosition(melodyMidi, tuning, frets, FRET_COUNT, chosenPosition)),
    [melodyMidi, tuning, frets, chosenPosition]
  );

  // Notes behind the main ones: the key while editing, otherwise Harmony's scale overlay
  const key = song?.key ?? null;
  const backgroundNotes = useMemo<HighlightedNote[]>(() => {
    if (!key) return [];
    if (!isEditing) return getScaleOverlay(scaleOverlay, key, tuning, frets, chordRoot ?? null);
    const chromas = getKeyChromas(key);
    return tuning.flatMap((open, i) =>
      Array.from({ length: FRET_COUNT + 1 }, (_, fret) => ({ fret, midi: (Note.midi(open) ?? 0) + fret }))
        .filter(({ midi }) => chromas.includes(midi % 12))
        .map(({ fret, midi }) => ({
          stringIndex: i as StringIndex, fret, note: getNoteName(midi, key), color: KEY_NOTE_COLOR, emphasis: 'ring' as const,
        }))
    );
  }, [key, isEditing, scaleOverlay, tuning, frets, chordRoot]);

  // The melody note: its own dot, unless the chord already shows it
  const marked = isEditing && candidate ? candidate : melodyPosition && melodyMidi !== null ? { ...melodyPosition, midi: melodyMidi } : null;
  const isInChord = marked !== null && shownFrets[marked.stringIndex] === marked.fret;
  const highlightedNotes: HighlightedNote[] =
    marked && !isInChord && key
      ? [...backgroundNotes, { ...marked, note: getNoteName(marked.midi, key), color: COLORS.ui.primary, keepsView: marked === candidate }]
      : backgroundNotes;

  /** What was selected when the editor started playback, to go back to afterwards */
  const returnToRef = useRef<{ noteId: string | null; slotIndex: number | null } | null>(null);
  const lastTapRef = useRef<(NeckPosition & { time: number }) | null>(null);

  const stop = () => {
    stopProgression();
    setPlaying(false);
    timelineRef.current?.setPosition(null);
    const returnTo = returnToRef.current;
    returnToRef.current = null;
    if (returnTo?.noteId) select(returnTo.noteId, selectedChordId);
    else if (returnTo?.slotIndex != null) openSlot(returnTo.slotIndex);
  };

  // Stop when the view closes or another song opens
  useEffect(() => {
    const timeline = timelineRef.current;
    return () => {
      stopProgression();
      timeline?.setPosition(null);
    };
  }, [openCount, stopProgression]);

  const handlePlayStop = () => {
    if (isPlaying) {
      stop();
      return;
    }
    if (!song) return;

    returnToRef.current = isEditing ? { noteId: selectedNoteId, slotIndex: slot?.index ?? null } : null;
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
    setFocus('melody');
    if (timed.note.midi !== null) playNote(Note.fromMidi(timed.note.midi));
  };

  /** Apply an edit, then play the note it leaves selected */
  const edit = (change: (melody: readonly MelodyNote[], selected: number) => MelodyEdit) => {
    if (isPlaying) stop();
    editMelody(change);
    setFocus('melody');
    const state = useExplorerStore.getState();
    const midi = state.song?.melody.find((n) => n.id === state.selectedNoteId)?.midi ?? null;
    if (midi !== null) playNote(Note.fromMidi(midi));
  };

  const isPlayable = useCallback((midi: number) => getNoteSpots(midi, tuning, FRET_COUNT).length > 0, [tuning]);

  /** Add the tapped note to the slot, or give it to the selected note */
  const commit = ({ midi, stringIndex, fret }: NonNullable<typeof candidate>) => {
    const position = { stringIndex, fret };
    if (slot) {
      fillSlot({ midi, position });
      playNote(Note.fromMidi(midi));
    } else if (selectedNote && !(melodyMidi === midi && isSamePlace(melodyPosition, position))) {
      edit((melody, selected) => setPitch(melody, selected, midi, position));
    }
  };

  /** One tap only listens. A quick second tap on the same fret adds or updates */
  const handleFret = (stringIndex: StringIndex, fret: number) => {
    const open = Note.midi(tuning[stringIndex]);
    if (!key || open === null || fret < 0) return;
    const midi = open + fret;
    if (!getKeyChromas(key).includes(midi % 12)) return;

    const lastTap = lastTapRef.current;
    const time = performance.now();
    if (lastTap && isSamePlace(lastTap, { stringIndex, fret }) && time - lastTap.time < DOUBLE_TAP_MS) {
      lastTapRef.current = null;
      commit({ stringIndex, fret, midi });
      return;
    }
    lastTapRef.current = { stringIndex, fret, time };
    setCandidate({ stringIndex, fret, midi });
    playNote(Note.fromMidi(midi));
  };

  const handleStep = (direction: 1 | -1) => {
    if (melodyMidi === null || !key) return;
    const midi = stepPitch(melodyMidi, direction, getKeyChromas(key), isPlayable);
    if (midi === null) return;
    // Stay near where the hand already is
    const from = melodyPosition?.fret ?? 0;
    const position = getNoteSpots(midi, tuning, FRET_COUNT).reduce((best, spot) =>
      Math.abs(spot.fret - from) < Math.abs(best.fret - from) ? spot : best
    );
    edit((melody, selected) => setPitch(melody, selected, midi, position));
  };

  const spots = melodyMidi === null ? [] : getNoteSpots(melodyMidi, tuning, FRET_COUNT);
  const spotIndex = spots.findIndex((s) => s.stringIndex === melodyPosition?.stringIndex && s.fret === melodyPosition.fret);

  const handlePosition = (step: number) => {
    const position = spots[(spotIndex + step + spots.length) % spots.length];
    if (melodyMidi !== null && position) edit((melody, selected) => setPitch(melody, selected, melodyMidi, position));
  };

  const handleUndo = () => {
    if (isPlaying) stop();
    undo();
  };

  const handleSelectChord = (chordId: string) => {
    if (!song) return;
    if (isPlaying) stop();
    const chord = song.chords.find((c) => c.id === chordId);
    if (!chord) return;
    select(getNoteAt(song.melody, chord.start)?.id ?? null, chordId);
    playChordFrets(getChordFrets(chord, tuning));
    setFocus('chords');
    setEditorOpen(false);
  };

  const handleVoicing = (step: number) => {
    if (!selectedChord || voicingCount < 2) return;
    if (isPlaying) stop();
    const voicingIndex = (selectedChord.voicingIndex + step + voicingCount) % voicingCount;
    setVoicingIndex(selectedChord.id, voicingIndex);
    playChordFrets(getChordFrets({ ...selectedChord, voicingIndex }, tuning));
  };

  const tabs = useExplorerLibraryTabs({
    onSelectKey: (newKey) => {
      if (isPlaying) stop();
      setKey(newKey);
    },
    canClearKey: song === null,
    onSelectTuning: setTuning,
  });

  const melodyLength = song?.melody.length ?? 0;
  /** Selected place in the melody. The slot sits before the note with the same index */
  const cursor = slot ? slot.index : selectedIndex;

  const handleOpenSlot = (index: number) => {
    if (isPlaying) stop();
    openSlot(index);
    setFocus('melody');
  };

  const moveTo = (step: 1 | -1) => {
    if (!song) return;
    // From the slot, the next note is the one it sits in front of
    const next = slot && step === 1 ? cursor : cursor + step;
    const note = song.melody[next];
    if (note) handleSelectNote(note.id);
    else handleOpenSlot(next < 0 ? 0 : melodyLength);
  };

  const getTitle = () => {
    if (!song || !key) return '';
    if (melodyLength === 0) return 'First note';
    if (cursor < 0) return 'Your melody';
    const start = song.melody.slice(0, cursor).reduce((sum, note) => sum + note.length, 0);
    const barLength = getBarLength(song.timeSignature);
    const bar = Math.floor(start / barLength) + 1;
    const beat = Math.floor((start % barLength) / getBeatLength(song.timeSignature)) + 1;
    const name = slot ? 'Next note' : melodyMidi === null ? 'Rest' : getNoteName(melodyMidi, key);
    return `${name} · Bar ${bar}, beat ${beat}`;
  };

  const isNewNote =
    candidate !== null && (slot !== null || candidate.midi !== melodyMidi || !isSamePlace(candidate, melodyPosition));
  const tieIndex = song && !slot ? getTieIndex(song.melody, selectedIndex) : null;
  const isTied = tieIndex !== null && Boolean(song?.melody[tieIndex].isTied);

  const getHint = () => {
    if (!isEditing) return 'Tap a note to change it, or + to add one';
    if (candidate && key && isNewNote) return `${getNoteName(candidate.midi, key)}: double-tap or press ${slot ? 'Add' : 'Update'}`;
    if (slot) return 'Tap the neck to hear a note';
    return isTied ? 'Tied notes change together' : 'Tap the neck to try another note';
  };

  const editor = song && (
    <MelodyEditor
      selection={!isEditing ? null : slot ? 'slot' : !selectedNote ? null : melodyMidi === null ? 'rest' : 'note'}
      title={getTitle()}
      hint={getHint()}
      length={isEditing ? slot?.length ?? selectedNote?.length ?? null : null}
      isTied={isEditing && isTied}
      isPlaying={isPlaying}
      canPlay={melodyLength > 0 || song.chords.length > 0}
      canUndo={undoStack.length > 0}
      canCommit={isEditing && isNewNote}
      hasPrevious={slot?.index !== 0}
      hasNext={slot?.index !== melodyLength}
      onDone={isMobile ? () => setEditorOpen(false) : undefined}
      onMove={moveTo}
      onPlayStop={handlePlayStop}
      onUndo={handleUndo}
      onCommit={() => candidate && commit(candidate)}
      onDelete={() => edit(deleteNote)}
      onLength={(length) => (slot ? setSlotLength(length) : edit((melody, selected) => setLength(melody, selected, length)))}
      onStep={handleStep}
      onRest={() => (slot ? fillSlot({ midi: null }) : edit(makeRest))}
      onRepeat={() => edit((melody, selected) => repeatNote(melody, selected))}
      onTie={() => edit(toggleTie)}
      onInsert={() => handleOpenSlot(selectedIndex + 1)}
    />
  );

  const openEditor = () => {
    if (isPlaying) stop();
    if (!slot && !selectedNote) openSlot(melodyLength);
    setEditorOpen(true);
  };

  // While editing there is always an open place on the timeline: the selected one, or the end
  const canEdit = !isPlaying && (!isMobile || isEditorOpen);
  const endSlot = { index: melodyLength, length: song?.melody[melodyLength - 1]?.length ?? DEFAULT_NOTE_LENGTH, isSelected: false };
  const shownSlot = !canEdit ? null : slot ? { ...slot, isSelected: isEditing } : endSlot;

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
            openCount={openCount}
            slot={shownSlot}
            onSelectNote={handleSelectNote}
            onSelectSlot={() => shownSlot && handleOpenSlot(shownSlot.index)}
            onSelectChord={handleSelectChord}
          />
        ) : (
          <div className={styles.emptyHint}>Hear how a melody and its chords fit together</div>
        )}
      </div>

      <div className={styles.fretboardSection} ref={neckRef}>
        {!song && (
          <div className={styles.fretboardOverlay}>
            <p className={styles.fretboardOverlayText}>Start with a melody</p>
            <div className={styles.overlayButtons}>
              <button className={styles.fretboardOverlayBtn} onClick={() => openLibrary('key')}>
                Make my own
              </button>
              <button className={explorer.secondary} onClick={() => openLibrary('melodies')}>
                Try an example
              </button>
            </div>
          </div>
        )}
        <Fretboard
          guitarStringState={shownFrets}
          tuning={tuning}
          displayMode="notes"
          rootNote={selectedChord?.root ?? null}
          highlightedNotes={highlightedNotes}
          activeNotePosition={marked}
          interactive={isEditing}
          onFretClick={handleFret}
        />
      </div>

      <div className={styles.buttonsRow}>
        <button
          className={`${styles.playButton} ${isPlaying ? styles.playing : ''}`}
          onClick={handlePlayStop}
          disabled={!song || (song.melody.length === 0 && song.chords.length === 0)}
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

      {isEditing ? (
        <PositionNav
          label={spots.length ? `Position ${spotIndex + 1} of ${spots.length}` : 'Position'}
          onPrev={() => handlePosition(-1)}
          onNext={() => handlePosition(1)}
          prevDisabled={spots.length < 2}
          nextDisabled={spots.length < 2}
          inactive={spots.length === 0}
        />
      ) : (
        <PositionNav
          label={selectedChord && voicingCount ? `${selectedChord.voicingIndex + 1} of ${voicingCount}` : 'Position'}
          onPrev={() => handleVoicing(-1)}
          onNext={() => handleVoicing(1)}
          prevDisabled={voicingCount < 2}
          nextDisabled={voicingCount < 2}
          inactive={!selectedChord}
        />
      )}

      {song && (
        <div className={styles.controls}>
          {isMobile ? (
            <button className={explorer.editButton} onClick={openEditor}>
              {melodyLength ? 'Edit melody' : 'Add notes'}
            </button>
          ) : (
            editor
          )}
          <TempoControl
            tempo={song.tempo}
            onTempoChange={(tempo) => {
              if (isPlaying) stop();
              setTempo(tempo);
            }}
          />
          <TimeSignatureControl
            value={song.timeSignature}
            onChange={(timeSignature) => {
              if (isPlaying) stop();
              setTimeSignature(timeSignature);
            }}
          />
          {!canSave && <p className={explorer.warning}>This browser isn't letting the app save. Your melody will be lost when you close the page.</p>}
        </div>
      )}

      {isMobile && isEditorOpen && song && (
        <EditorSheet belowRef={neckRef}>
          {editor}
        </EditorSheet>
      )}

      <LibrarySheetProvider playNote={playNote} isAudioLoaded={isLoaded}>
        <LibrarySheet tabs={tabs} />
      </LibrarySheetProvider>
    </div>
  );
}
