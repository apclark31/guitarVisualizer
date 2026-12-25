/**
 * HarmonyContent - Chord progression builder
 *
 * Main component for Harmony mode. Renders inside AppShell via React Router Outlet.
 * Reads key context from shared store, manages progression state in useHarmonyStore.
 */

import { useEffect, useState, useCallback, useMemo } from 'react';
import { Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useSharedStore } from '../../shared/store';
import { useHarmonyStore } from './store/useHarmonyStore';
import { ProgressionBuilder } from './components/controls/ProgressionBuilder';
import { ProgressionTimeline } from './components/visuals/ProgressionTimeline';
import { ChordCard } from './components/visuals/ChordCard';
import { HarmonyTitle } from './components/controls/HarmonyTitle';
import { ExplorerView } from './components/explorer/ExplorerView';
import { TempoControl } from './components/controls/TempoControl';
import { useHarmonyAudioEngine } from './hooks/useHarmonyAudioEngine';
import { Fretboard } from '../../shared/components/Fretboard';
import { LibrarySheet, LibrarySheetProvider } from '../../shared/components/LibrarySheet';
import { useHarmonyLibraryTabs } from './components/library/useHarmonyLibraryTabs';
import { getPresetById } from './config/presets';
import { PositionNav } from '../../shared/components/PositionNav/PositionNav';
import { decodeKeyFromUrl, encodeKeyForUrl } from '../chords/config/constants';
import { getScaleOverlay, resolveOverlayScale } from './lib/scale-overlay';
import { getPlayableProgression } from './lib/progression-song';
import { getChordAt } from './lib/song-timeline';
import { getViewFromUrl, HARMONY_PATHS, loadLastView, storeLastView } from './lib/harmony-view';
import { warmLinkPreview } from '../../shared/lib/link-preview';
import styles from './HarmonyContent.module.css';

export function HarmonyContent() {
  const [searchParams] = useSearchParams();

  // Shared state
  const { tuning, keyContext, setKeyContext, openLibrary } = useSharedStore();

  // Share copied feedback
  const [copied, setCopied] = useState(false);

  // Harmony state
  const {
    progression,
    selectedChordId,
    activePresetId,
    availableVoicings,
    tempo,
    isPlaying,
    playingChordId,
    guitarStringState,
    displayMode,
    scaleOverlay,
    addChord,
    addCustomChord,
    removeChord,
    clearProgression,
    selectChord,
    setVoicingIndex,
    setTempo,
    loadPreset,
    setPlaying,
    setPlayingChordId,
    restoreFromUrl,
  } = useHarmonyStore();

  // Audio engine, shared with the Explorer view
  const audio = useHarmonyAudioEngine();
  const { isLoaded, startAudio, playSong, stopProgression, playChord, playNote, playNotes } = audio;

  // Which view is open. Null at the front door, before anyone has chosen
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const view = getViewFromUrl(pathname, search);
  const lastView = view ? null : loadLastView();

  useEffect(() => {
    if (!view) return;
    storeLastView(view);
    return () => {
      stopProgression();
      setPlaying(false);
    };
  }, [view, stopProgression, setPlaying]);

  // Set document title
  useEffect(() => {
    document.title = view === 'explorer' ? 'Harmony Explorer | Fret Atlas' : 'Harmony | Fret Atlas';
  }, [view]);

  // Restore from URL on mount
  useEffect(() => {
    const keyParam = searchParams.get('k');
    const progressionParam = searchParams.get('p');
    const bpmParam = searchParams.get('bpm');

    if (keyParam) {
      const decoded = decodeKeyFromUrl(keyParam);
      if (decoded) {
        setKeyContext(decoded);
      }
    }

    if (progressionParam) {
      const degrees = progressionParam.split(',').map(Number).filter(d => d >= 1 && d <= 7);
      if (degrees.length > 0) {
        // Small delay to let key context settle
        setTimeout(() => {
          restoreFromUrl({
            degrees,
            tempo: bpmParam ? parseInt(bpmParam, 10) : undefined,
          });
        }, 0);
      }
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Get selected chord for voicing nav
  const selectedChord = progression.find(c => c.id === selectedChordId);
  const rootNote = selectedChord?.root ?? null;

  // Scale shown behind the current chord
  const overlayNotes = useMemo(
    () => getScaleOverlay(scaleOverlay, keyContext, tuning, guitarStringState, rootNote),
    [scaleOverlay, keyContext, tuning, guitarStringState, rootNote]
  );
  const overlayLabel =
    scaleOverlay.isOn && keyContext
      ? `${keyContext.root} ${resolveOverlayScale(keyContext.type, scaleOverlay.scaleType).label}`
      : 'Off';

  // Handle play/stop
  const handlePlayStop = async () => {
    if (!isLoaded) {
      await startAudio();
    }

    if (isPlaying) {
      stopProgression();
      setPlaying(false);
      return;
    }

    if (progression.length === 0) return;

    setPlaying(true);
    let lastChordId: string | null = null;
    playSong(
      getPlayableProgression(progression, tempo),
      (position) => {
        const chordId = getChordAt(progression, position)?.id ?? null;
        if (chordId === lastChordId) return;
        lastChordId = chordId;
        setPlayingChordId(chordId);
      },
      () => setPlaying(false),
    );
  };

  // Handle share
  const handleShare = useCallback(() => {
    if (!keyContext || progression.length === 0) return;

    const params = new URLSearchParams();
    params.set('k', encodeKeyForUrl(keyContext.root, keyContext.type));
    params.set('p', progression.map(c => c.degree).join(','));
    if (tempo !== 100) {
      params.set('bpm', String(tempo));
    }

    const url = `${window.location.origin}/harmony/?${params.toString()}`;
    warmLinkPreview(url);
    navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }, [keyContext, progression, tempo]);

  // Handle voicing navigation
  const handlePrevVoicing = () => {
    if (!selectedChord || availableVoicings.length <= 1) return;
    const newIndex = selectedChord.voicingIndex > 0
      ? selectedChord.voicingIndex - 1
      : availableVoicings.length - 1;
    setVoicingIndex(selectedChord.id, newIndex);
  };

  const handleNextVoicing = () => {
    if (!selectedChord || availableVoicings.length <= 1) return;
    const newIndex = selectedChord.voicingIndex < availableVoicings.length - 1
      ? selectedChord.voicingIndex + 1
      : 0;
    setVoicingIndex(selectedChord.id, newIndex);
  };

  // Handle custom chord insertion (from picker)
  const handleInsertCustom = (root: string, quality: string) => {
    addCustomChord(root, quality);
  };

  // Tuning selection handler (simple - no notes to adapt)
  const handleTuningSelect = useCallback((newTuning: string[], name: string) => {
    useSharedStore.getState().setTuning(newTuning, name);
  }, []);

  // Library tabs
  const harmonyTabs = useHarmonyLibraryTabs({
    onInsertChord: handleInsertCustom,
    playNotes,
    onSelectTuning: handleTuningSelect,
    activePresetId,
    onSelectPreset: loadPreset,
  });

  // Handle chord card tap — select + audio preview
  const handleChordTap = async (chordId: string) => {
    if (!isLoaded) {
      await startAudio();
    }
    selectChord(chordId);
    const chord = progression.find(c => c.id === chordId);
    if (chord) {
      playChord(chord);
    }
  };

  const preset = activePresetId ? getPresetById(activePresetId) : null;
  const presetLabel = preset?.name ?? (keyContext ? 'Custom Progression' : null);

  if (lastView) return <Navigate to={HARMONY_PATHS[lastView]} replace />;
  if (view === 'explorer') return <ExplorerView audio={audio} />;

  return (
    <div className={styles.harmonyLayout}>
      <div className={styles.headerZone}>
        <HarmonyTitle
          keyContext={keyContext}
          name={presetLabel}
          emptyLabel={view ? undefined : 'Harmony'}
          onOpen={() => openLibrary(keyContext ? 'presets' : 'key')}
        />
        <ProgressionTimeline>
          {progression.length > 0 ? (
            progression.map((chord) => (
              <ChordCard
                key={chord.id}
                chord={chord}
                isSelected={chord.id === selectedChordId}
                isPlaying={chord.id === playingChordId}
                onSelect={() => handleChordTap(chord.id)}
                onRemove={() => removeChord(chord.id)}
              />
            ))
          ) : (
            <div className={styles.emptyHint}>
              {!view
                ? 'Build a progression, or find chords for a melody'
                : keyContext ? 'Add chords below' : 'Choose a key to get started'}
            </div>
          )}
        </ProgressionTimeline>
      </div>

      <div className={styles.fretboardSection}>
        {!view && (
          <div className={styles.fretboardOverlay}>
            <p className={styles.fretboardOverlayText}>How do you want to start?</p>
            <div className={styles.overlayButtons}>
              <button className={styles.fretboardOverlayBtn} onClick={() => navigate(HARMONY_PATHS.progressions)}>
                With chords
              </button>
              <button className={styles.fretboardOverlayBtn} onClick={() => navigate(HARMONY_PATHS.explorer)}>
                With a melody
              </button>
            </div>
          </div>
        )}
        {view && !keyContext && progression.length === 0 && (
          <div className={styles.fretboardOverlay}>
            <p className={styles.fretboardOverlayText}>Choose a key to get started</p>
            <button
              className={styles.fretboardOverlayBtn}
              onClick={() => openLibrary('key')}
            >
              Select Key
            </button>
          </div>
        )}
        <Fretboard
          guitarStringState={guitarStringState}
          tuning={tuning}
          displayMode={displayMode}
          rootNote={rootNote}
          highlightedNotes={overlayNotes}
          interactive={false}
        />
      </div>

      <div className={styles.buttonsRow}>
        <button
          className={`${styles.playButton} ${isPlaying ? styles.playing : ''}`}
          onClick={handlePlayStop}
          disabled={progression.length === 0}
        >
          {isPlaying ? (
            <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
              <rect x="6" y="4" width="4" height="16" />
              <rect x="14" y="4" width="4" height="16" />
            </svg>
          ) : (
            <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
              <path d="M8 5v14l11-7z" />
            </svg>
          )}
          {isPlaying ? 'Stop' : 'Play'}
        </button>
        <button
          className={styles.shareButton}
          onClick={handleShare}
          disabled={!keyContext || progression.length === 0}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8" />
            <polyline points="16 6 12 2 8 6" />
            <line x1="12" y1="2" x2="12" y2="15" />
          </svg>
          {copied ? 'Copied!' : 'Share'}
        </button>
      </div>

      <PositionNav
        label={selectedChord ? `${selectedChord.voicingIndex + 1} of ${availableVoicings.length}` : 'Position'}
        onPrev={handlePrevVoicing}
        onNext={handleNextVoicing}
        prevDisabled={!selectedChord || availableVoicings.length <= 1}
        nextDisabled={!selectedChord || availableVoicings.length <= 1}
        inactive={!selectedChord}
      />

      <div className={styles.controls}>
        <ProgressionBuilder
          onAddChord={addChord}
          onCustomChord={() => openLibrary('library')}
        />
        <TempoControl tempo={tempo} onTempoChange={setTempo} />
        <div className={styles.controlRow}>
          {keyContext && (
            <button
              className={styles.presetsBtn}
              onClick={() => openLibrary('presets')}
            >
              Presets
            </button>
          )}
          {keyContext && (
            <button
              className={`${styles.presetsBtn} ${scaleOverlay.isOn ? styles.scaleBtnOn : ''}`}
              onClick={() => openLibrary('scale')}
            >
              Scale: {overlayLabel}
            </button>
          )}
          <button
            className={styles.clearBtn}
            onClick={clearProgression}
            disabled={progression.length === 0}
          >
            Clear
          </button>
        </div>
      </div>

      <LibrarySheetProvider playNote={playNote} isAudioLoaded={isLoaded}>
        <LibrarySheet tabs={harmonyTabs} />
      </LibrarySheetProvider>
    </div>
  );
}
