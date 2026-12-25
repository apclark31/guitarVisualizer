/**
 * HarmonyContent - One song, with a chord lane and a melody lane
 *
 * Renders inside AppShell. Either lane can start a song, and the other stays hidden until it
 * is added. The song lives in useSongStore; what each lane does is in useChordLane and
 * useMelodyLane.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { Note } from '@tonaljs/tonal';
import { Fretboard } from '../../shared/components/Fretboard';
import { LibrarySheet, LibrarySheetProvider } from '../../shared/components/LibrarySheet';
import { PositionNav } from '../../shared/components/PositionNav/PositionNav';
import { decodeKeyFromUrl } from '../chords/config/constants';
import { FRET_COUNT } from '../../shared/config/constants';
import { getIntervalColor } from '../../shared/config/theme';
import { useIsMobile } from '../../shared/hooks/useIsMobile';
import { warmLinkPreview } from '../../shared/lib/link-preview';
import { useSharedStore } from '../../shared/store';
import type { GuitarStringState, HighlightedNote, KeyContext, MelodyTag, StringIndex } from '../../shared/types';
import { HarmonyTitle } from './components/controls/HarmonyTitle';
import { TempoControl } from './components/controls/TempoControl';
import { TimeSignatureControl } from './components/controls/TimeSignatureControl';
import { TAB_EDIT_STEP_WIDTH, TIMELINE_STEP_WIDTH } from './config/constants';
import { useHarmonyLibraryTabs } from './components/library/useHarmonyLibraryTabs';
import { EditorDrawer } from './components/song/EditorDrawer';
import { LaneEditor } from './components/song/LaneEditor';
import { LaneTabs } from './components/song/LaneTabs';
import { SongTimeline } from './components/song/SongTimeline';
import type { SongTimelineHandle, SongViewProps } from './components/song/SongRow';
import { useTabEditing } from './hooks/useTabEditing';
import { useTabHotkeys } from './hooks/useTabHotkeys';
import { useSheetTop } from './hooks/useSheetTop';
import { useChordLane } from './hooks/useChordLane';
import { useHarmonyAudioEngine } from './hooks/useHarmonyAudioEngine';
import { useMelodyLane } from './hooks/useMelodyLane';
import { useSongPlayer } from './hooks/useSongPlayer';
import { getExampleById, getExamplePath, getLinkedSongId, getSharePath, HARMONY_PATH, SONGS_PATH } from './lib/build-song';
import { getChordsEnd } from './lib/chord-edit';
import { getKeyChromas } from './lib/melody-edit';
import { getNoteName } from './lib/note-names';
import { getScaleOverlay, resolveOverlayScale } from './lib/scale-overlay';
import { decodeSong } from './lib/song-link';
import { getDefaultChordLength } from './lib/song-timeline';
import { useHarmonyStore } from './store/useHarmonyStore';
import { useSongStore } from './store/useSongStore';
import type { Lane } from './types/song';
import styles from './HarmonyContent.module.css';

const EMPTY_NECK: GuitarStringState = { 0: null, 1: null, 2: null, 3: null, 4: null, 5: null };
const KEY_NOTE_COLOR = '#857e7a';
const COPIED_MS = 2000;

export function HarmonyContent() {
  const [searchParams] = useSearchParams();
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const isMobile = useIsMobile();
  const timelineRef = useRef<SongTimelineHandle>(null);
  const tabsRef = useRef<HTMLDivElement>(null);
  const neckRef = useRef<HTMLDivElement>(null);
  const [copied, setCopied] = useState(false);
  /** The lane to start with, while a key is being chosen */
  const [firstLane, setFirstLane] = useState<Lane>('chords');

  const { tuning, keyContext, setKeyContext, setTuning, openLibrary, isLibraryOpen, songView: songViewStyle, tabTracks, tabRhythm } = useSharedStore();
  const hasSong = useSongStore((state) => state.song !== null);
  // Without a song, the neck holds the start choice
  const isNeckHidden = useSharedStore((state) => state.isNeckHidden) && hasSong;
  const scaleOverlay = useHarmonyStore((state) => state.scaleOverlay);
  const {
    song, isTemplate, lanes, focus, selectedNoteId, slot, selectedChordId, chordSlot, isPlaying, isEditorOpen, candidate,
    openCount, undoStack, redoStack, canSave,
    openShared, openExample, startSong, openLane, toggleLaneShown, toggleLaneMuted, clearLane, setEditorOpen,
    setTempo, setTimeSignature, setKey, undo, redo, editStart, saveEdit, cancelEdit,
  } = useSongStore();

  const sheetTop = useSheetTop(neckRef, isLibraryOpen);
  const linkedSongId = getLinkedSongId(pathname);

  const audio = useHarmonyAudioEngine();
  const { isLoaded, playNote, playNotes } = audio;
  const { stop, togglePlay: togglePlayer } = useSongPlayer(audio, timelineRef);
  const togglePlay = () => {
    saveEdit();
    togglePlayer();
  };
  const chordLane = useChordLane({ playNotes, stop, onMore: () => openLibrary('library') });
  const melodyLane = useMelodyLane({ playNote, stop });
  const isTab = isNeckHidden && songViewStyle === 'tab';
  const tabEditing = useTabEditing({ isTab, isMobile, melodyLane });

  useEffect(() => {
    document.title = 'Harmony | Fret Atlas';
  }, []);

  // Open the song in a shared link
  useEffect(() => {
    const shared = decodeSong(searchParams);
    if (shared) openShared(shared);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Open the song that lives at this address, unless it is open already
  useEffect(() => {
    if (!linkedSongId) return;
    const key = decodeKeyFromUrl(new URLSearchParams(search).get('k') ?? '');
    const open = useSongStore.getState();
    const wanted = key ?? getExampleById(linkedSongId)?.key;
    const isOpen = open.isTemplate && open.song?.id === linkedSongId &&
      open.song.key.root === wanted?.root && open.song.key.type === wanted?.type;
    if (!isOpen) openExample(linkedSongId, key);
  }, [linkedSongId, search, openExample]);

  // The address follows the song. Once one is changed it is yours, so reloading should open your copy
  useEffect(() => {
    // Read here, as the effects above may just have opened another one
    const { song: openSong, isTemplate: isUnchanged } = useSongStore.getState();
    if (linkedSongId && !getExampleById(linkedSongId)) return;
    if (openSong && isUnchanged && getExampleById(openSong.id)) {
      const path = getExamplePath(openSong.id, openSong.key);
      if (path !== pathname + search) navigate(path, { replace: true });
    } else if (linkedSongId || (openSong && !isUnchanged && search)) {
      navigate(HARMONY_PATH, { replace: true });
    }
  }, [song, isTemplate, linkedSongId, pathname, search, navigate]);

  // Harmony has one key: opening a song brings its key along
  const songRoot = song?.key.root;
  const songType = song?.key.type;
  useEffect(() => {
    if (songRoot && songType) setKeyContext({ root: songRoot, type: songType });
  }, [songRoot, songType, openCount, setKeyContext]);

  /** The lane whose tools are open. On phones they are in a drawer */
  const openEditorLane = song && (!isMobile || isEditorOpen) ? focus : null;
  /** The neck shows the key's notes to pick from, instead of the chord */
  const isPickingNotes = openEditorLane === 'melody' && !isPlaying;

  const { chord, frets, voicingCount } = chordLane;
  const chordRoot = chord?.root ?? null;
  const songKey = song?.key ?? null;

  const backgroundNotes = useMemo<HighlightedNote[]>(() => {
    if (!songKey) return [];
    if (!isPickingNotes) return getScaleOverlay(scaleOverlay, songKey, tuning, frets, chordRoot);
    const chromas = getKeyChromas(songKey);
    const rootChroma = chordRoot === null ? null : Note.chroma(chordRoot) ?? null;
    const chordChromas = tuning.flatMap((open, i) => {
      const fret = frets[i as StringIndex];
      return fret === null ? [] : ((Note.midi(open) ?? 0) + fret) % 12;
    });
    // Notes of the current chord get its colors, so they stand out as safe choices
    const getColor = (midi: number) =>
      rootChroma !== null && chordChromas.includes(midi % 12) ? getIntervalColor(midi - rootChroma) : KEY_NOTE_COLOR;
    return tuning.flatMap((open, i) =>
      Array.from({ length: FRET_COUNT + 1 }, (_, fret) => ({ fret, midi: (Note.midi(open) ?? 0) + fret }))
        .filter(({ midi }) => chromas.includes(midi % 12))
        .map(({ fret, midi }) => ({
          stringIndex: i as StringIndex, fret, note: getNoteName(midi, songKey), color: getColor(midi), emphasis: 'ring' as const,
        }))
    );
  }, [songKey, isPickingNotes, scaleOverlay, tuning, frets, chordRoot]);

  const shownFrets = isPickingNotes ? EMPTY_NECK : frets;
  const { midi: melodyMidi, position: melodyPosition } = melodyLane;
  const melodyTag = useMemo<MelodyTag | null>(() => {
    const isCandidate = isPickingNotes && candidate !== null;
    const marked = isCandidate
      ? candidate
      : melodyPosition && melodyMidi !== null ? { ...melodyPosition, midi: melodyMidi } : null;
    if (!marked || !songKey) return null;
    const { stringIndex, fret, midi } = marked;
    const rootChroma = chordRoot === null ? null : Note.chroma(chordRoot) ?? null;
    const isInChord = !isPickingNotes && rootChroma !== null && frets[stringIndex] === fret;
    return {
      stringIndex, fret, note: getNoteName(midi, songKey), keepsView: isCandidate,
      ...(isInChord ? { chordColor: getIntervalColor(midi - rootChroma) } : {}),
    };
  }, [isPickingNotes, candidate, melodyPosition, melodyMidi, songKey, chordRoot, frets]);

  const handleStart = (lane: Lane) => {
    if (keyContext) {
      startSong(keyContext, lane);
      return;
    }
    setFirstLane(lane);
    openLibrary('key');
  };

  const handleSelectKey = (key: KeyContext) => {
    stop();
    if (song) setKey(key);
    else startSong(key, firstLane);
  };

  const handleSelectLane = (lane: Lane) => {
    stop();
    saveEdit();
    const isClosing = isMobile && isEditorOpen && focus === lane && lanes[lane].isAdded;
    openLane(lane);
    setEditorOpen(!isClosing);
  };

  const handleShare = useCallback(() => {
    if (!song) return;
    const url = `${window.location.origin}${getSharePath(song)}`;
    warmLinkPreview(url);
    navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), COPIED_MS);
  }, [song]);

  const withStop = <T extends unknown[]>(action: (...args: T) => void) => (...args: T) => {
    stop();
    action(...args);
  };

  // An edit that isn't kept yet is what undo takes back first
  const handleUndo = withStop(editStart ? cancelEdit : undo);
  useTabHotkeys({
    isOn: isTab && !isMobile,
    tab: tabEditing,
    editor: focus === 'melody' ? melodyLane.getEditor() : null,
    togglePlay,
    onInsert: () => {
      saveEdit();
      melodyLane.selectSlot(slot ? slot.index : tabEditing.index + 1);
    },
    onUndo: handleUndo,
    onRedo: withStop(redo),
  });

  const harmonyTabs = useHarmonyLibraryTabs({
    onChooseChord: (content) => {
      if (!song) startSong(keyContext ?? { root: 'C', type: 'major' }, 'chords');
      openLane('chords');
      chordLane.choose(content, true);
    },
    onSelectKey: handleSelectKey,
    canClearKey: song === null,
    onSelectTuning: setTuning,
  });

  // A song that doesn't exist, and links from when Harmony had two views
  if (linkedSongId) {
    if (!getExampleById(linkedSongId)) return <Navigate to={SONGS_PATH} replace />;
  } else if (pathname !== HARMONY_PATH && pathname !== HARMONY_PATH.slice(0, -1)) return <Navigate to={HARMONY_PATH} replace />;

  const isEmpty = !song || (song.melody.length === 0 && song.chords.length === 0);
  const editorProps = focus === 'melody' ? tabEditing.getEditor(melodyLane.getEditor()) : chordLane.getEditor();
  const editor = editorProps && (
    <LaneEditor
      {...editorProps}
      canUndo={undoStack.length > 0}
      canRedo={redoStack.length > 0}
      onUndo={handleUndo}
      onRedo={withStop(redo)}
      onClose={isMobile ? () => setEditorOpen(false) : undefined}
    />
  );
  const laneTabs = (
    <LaneTabs
      lanes={lanes}
      openLane={openEditorLane}
      onSelect={handleSelectLane}
      onToggleShown={toggleLaneShown}
      onToggleMuted={toggleLaneMuted}
    />
  );

  // There is always a place to add to: the selected one, or the end
  const noteSlot = song && !isPlaying
    ? { ...(slot ?? { index: song.melody.length, length: song.melody.at(-1)?.length ?? 4 }), isSelected: slot !== null }
    : null;
  const nextChord = song && !isPlaying
    ? {
        ...(chordSlot ?? { start: getChordsEnd(song.chords), length: getDefaultChordLength(song.timeSignature) }),
        isSelected: chordSlot !== null,
      }
    : null;

  const songView: SongViewProps | null = song && {
    song,
    selectedNoteId,
    selectedChordId,
    isPlaying,
    openCount,
    lanes,
    focus,
    slot: noteSlot,
    chordSlot: nextChord,
    onSelectNote: tabEditing.chooseNote,
    onSelectSlot: () => {
      if (noteSlot) melodyLane.selectSlot(noteSlot.index);
      setEditorOpen(true);
    },
    onSelectChord: (chordId) => {
      saveEdit();
      chordLane.selectChord(chordId);
    },
    onDrag: (drag) => (drag.lane === 'melody' ? melodyLane : chordLane).drop(drag),
    onSelectChordSlot: (start) => {
      chordLane.selectSlot(start);
      setEditorOpen(true);
    },
  };

  const { positions } = melodyLane;
  const { editing } = tabEditing;
  const stepWidth = !editing ? TIMELINE_STEP_WIDTH : isMobile ? TAB_EDIT_STEP_WIDTH.phone : TAB_EDIT_STEP_WIDTH.desktop;
  const tab = isTab ? { tracks: tabTracks, rhythm: tabRhythm, tuning, positions, stepWidth, editing } : undefined;
  const { spots, spotIndex } = melodyLane;
  const isOnMelody = focus === 'melody' && lanes.melody.isAdded;
  const choices = isOnMelody ? spots.length : voicingCount;
  const choice = isOnMelody ? spotIndex : chord ? chord.voicingIndex : -1;
  const handleChoice = (by: 1 | -1) => (isOnMelody ? melodyLane.movePosition(by) : chordLane.stepVoicing(by));

  const overlayLabel = scaleOverlay.isOn && songKey
    ? `${songKey.root} ${resolveOverlayScale(songKey.type, scaleOverlay.scaleType).label}`
    : 'Off';

  return (
    <div className={styles.harmonyLayout}>
      <div className={styles.headerZone}>
        <HarmonyTitle keyContext={songKey} name={song?.name ?? 'Songs'} emptyLabel="Harmony" onOpen={() => openLibrary('songs')} />
        {songView && !isNeckHidden && <SongTimeline ref={timelineRef} {...songView} />}
        {!song && (
          <div className={styles.emptyHint}>Build a progression, or find chords for a melody</div>
        )}
      </div>

      <div className={`${styles.fretboardSection} ${isNeckHidden ? styles.songSection : ''}`} ref={neckRef}>
        {!song && (
          <div className={styles.fretboardOverlay}>
            <p className={styles.fretboardOverlayText}>How do you want to start?</p>
            <div className={styles.overlayButtons}>
              <button className={styles.fretboardOverlayBtn} onClick={() => handleStart('chords')}>With chords</button>
              <button className={styles.fretboardOverlayBtn} onClick={() => handleStart('melody')}>With a melody</button>
            </div>
          </div>
        )}
        {/* Keeps its place when hidden, so what is below moves as little as possible */}
        <div className={`${styles.neck} ${isNeckHidden ? styles.neckHidden : ''}`}>
          <Fretboard
            guitarStringState={shownFrets}
            tuning={tuning}
            displayMode="notes"
            rootNote={chordRoot}
            highlightedNotes={backgroundNotes}
            melodyTag={melodyTag}
            interactive={isPickingNotes}
            onFretClick={melodyLane.tapFret}
          />
        </div>
        {songView && isNeckHidden && <SongTimeline ref={timelineRef} {...songView} isTall tab={tab} />}
      </div>

      <div className={styles.buttonsRow}>
        <button className={`${styles.playButton} ${isPlaying ? styles.playing : ''}`} onClick={togglePlay} disabled={isEmpty}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            {isPlaying ? <path d="M6 4h4v16H6zM14 4h4v16h-4z" /> : <path d="M8 5v14l11-7z" />}
          </svg>
          {isPlaying ? 'Stop' : 'Play'}
        </button>
        <button className={styles.shareButton} onClick={handleShare} disabled={isEmpty}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8" />
            <polyline points="16 6 12 2 8 6" />
            <line x1="12" y1="2" x2="12" y2="15" />
          </svg>
          {copied ? 'Copied!' : 'Share'}
        </button>
      </div>

      <PositionNav
        label={choices > 0 ? `${choice + 1} of ${choices}` : 'Position'}
        onPrev={() => handleChoice(-1)}
        onNext={() => handleChoice(1)}
        prevDisabled={choices < 2}
        nextDisabled={choices < 2}
        inactive={choices === 0}
        action={isMobile && editorProps && (
          <button
            className={styles.deleteBtn}
            aria-label={focus === 'melody' ? 'Delete note' : 'Delete chord'}
            disabled={!editorProps.canDelete || isPlaying}
            onClick={editorProps.onDelete}
          >
            <svg viewBox="0 0 22 28" width="20" height="24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M4 8h14M8 8V5h6v3M6 8l1 15h8l1-15" />
            </svg>
          </button>
        )}
      />

      {song && (
        <div className={styles.controls}>
          <div>
            <div ref={tabsRef}>{laneTabs}</div>
            {!isMobile && editor}
          </div>
          <TempoControl tempo={song.tempo} onTempoChange={withStop(setTempo)} />
          <TimeSignatureControl value={song.timeSignature} onChange={withStop(setTimeSignature)} />
          <div className={styles.controlRow}>
            <button className={styles.presetsBtn} onClick={() => openLibrary('songs')}>Songs</button>
            <button className={`${styles.presetsBtn} ${scaleOverlay.isOn ? styles.scaleBtnOn : ''}`} onClick={() => openLibrary('scale')}>
              Scale: {overlayLabel}
            </button>
            <button className={styles.clearBtn} onClick={() => { stop(); clearLane(focus); }} disabled={song[focus].length === 0}>
              Clear {focus}
            </button>
          </div>
          {!canSave && <p className={styles.warning}>This browser isn't letting the app save. Your song will be lost when you close the page.</p>}
        </div>
      )}

      {isMobile && isEditorOpen && song && (
        <EditorDrawer tabsRef={tabsRef} tabs={laneTabs}>{editor}</EditorDrawer>
      )}

      <LibrarySheetProvider playNote={playNote} isAudioLoaded={isLoaded}>
        <LibrarySheet tabs={harmonyTabs} top={sheetTop} />
      </LibrarySheetProvider>
    </div>
  );
}
