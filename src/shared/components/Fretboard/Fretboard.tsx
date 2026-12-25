import { useRef, useEffect, useLayoutEffect, useState } from 'react';
import {
  FRET_COUNT,
  STRING_COUNT,
  MARKER_FRETS,
  DOUBLE_MARKER_FRETS,
  FRETBOARD_DIMENSIONS as BASE_DIM,
  FRETBOARD_DIMENSIONS_COMPACT as COMPACT_DIM,
} from '../../config/constants';
import { COLORS } from '../../config/theme';
import { useIsMobile } from '../../hooks/useIsMobile';
import { useNeckView } from '../../hooks/useNeckView';
import { useSharedStore } from '../../store/useSharedStore';
import { Note } from '@tonaljs/tonal';
import type { StringIndex, GuitarStringState, DisplayMode, HighlightedNote, MelodyTag } from '../../types';
import styles from './Fretboard.module.css';

/** Type for tour-highlighted frets */
interface TourHighlightFret {
  string: number;
  fret: number;
}

/** Calculate the note at a given string and fret */
function getNoteAtPosition(stringIndex: number, fret: number, tuning: readonly string[]): string {
  const openNote = tuning[stringIndex];
  const midi = Note.midi(openNote);
  if (midi === null) return '';
  const newMidi = midi + fret;
  return Note.fromMidi(newMidi);
}

/** Get just the note name without octave */
function getNoteName(fullNote: string): string {
  return Note.pitchClass(fullNote) || fullNote;
}

/** String thickness by index (0=low E, 5=high E) */
const STRING_THICKNESS = [2.5, 2.0, 1.6, 1.3, 1.0, 0.8];

/** Background notes (see HighlightedNote.emphasis), sized relative to a normal note */
const QUIET_DOT_SCALE = 0.42;
const RING_SCALE = 0.76;
const QUIET_DOT_COLOR = '#857e7a';

/** Melody tag, relative to a normal note. Large enough to cover the chord's dot */
const TAG_SCALE = 1.12;
const TAG_CORNER = 0.38;
const TAG_FILL = '#f5f5f5';
const TAG_INK = '#121212';

export interface FretboardProps {
  /** Current state of each guitar string */
  guitarStringState: GuitarStringState;
  /** Current tuning */
  tuning: readonly string[];
  /** Display mode (notes or intervals) */
  displayMode: DisplayMode;
  /** Root note for interval coloring (null for no coloring) */
  rootNote?: string | null;
  /** Whether frets are clickable (default true) */
  interactive?: boolean;
  /** Callback when a fret is clicked */
  onFretClick?: (stringIndex: StringIndex, fret: number) => void;
  /** Callback to play a note when clicked */
  onFretPlay?: (stringIndex: StringIndex, fret: number) => void;
  /** Pre-computed highlighted notes (for scale display) */
  highlightedNotes?: HighlightedNote[];
  /** Currently playing note position (for scale playback highlighting) */
  activeNotePosition?: { stringIndex: number; fret: number } | null;
  /** The melody note, on top of everything else */
  melodyTag?: MelodyTag | null;
  /** Data attribute for tour targeting */
  'data-tour'?: string;
}

export function Fretboard({
  guitarStringState,
  tuning,
  displayMode,
  rootNote = null,
  interactive = true,
  onFretClick,
  onFretPlay,
  highlightedNotes,
  activeNotePosition,
  melodyTag = null,
  'data-tour': dataTour,
}: FretboardProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const isLeftHanded = useSharedStore((state) => state.handedness === 'left');

  // Mobile gets larger string spacing (better tap targets)
  const isMobile = useIsMobile();
  const neckView = useNeckView();

  // Tour-highlighted frets (for guided placement)
  const [tourHighlights, setTourHighlights] = useState<TourHighlightFret[] | null>(null);

  // Listen for tour highlight events
  useEffect(() => {
    const handleTourHighlight = (event: CustomEvent<TourHighlightFret[] | null>) => {
      setTourHighlights(event.detail);
    };

    window.addEventListener('tour-highlight-frets', handleTourHighlight as EventListener);
    return () => {
      window.removeEventListener('tour-highlight-frets', handleTourHighlight as EventListener);
    };
  }, []);

  // Use mobile string spacing for larger tap targets
  const DIM = {
    ...BASE_DIM,
    STRING_SPACING: isMobile ? BASE_DIM.STRING_SPACING_MOBILE : BASE_DIM.STRING_SPACING,
    ...(isMobile && neckView !== 'scroll' ? COMPACT_DIM : {}),
  };

  const width = DIM.PADDING * 2 + DIM.NUT_WIDTH + FRET_COUNT * DIM.FRET_SPACING;

  // Phones scroll by default. Desktop shows the whole neck, but scrolls rather than
  // shrink below a readable size, unless someone has asked for the whole neck.
  const scrollViewWidth =
    DIM.PADDING * 2 + DIM.NUT_WIDTH + DIM.SCROLL_VIEW_FRETS * DIM.FRET_SPACING;
  const neckSize = {
    width: neckView === 'scroll' ? `${(width / scrollViewWidth) * 100}%` : '100%',
    minWidth:
      neckView === 'fit' ? 0 : Math.round(width * DIM.MIN_SCALE),
  };

  // Convert a right-handed x to the current orientation. Pass elementWidth for
  // rects, whose x is their left edge. Mirroring coordinates (rather than a CSS
  // flip) keeps text readable.
  const orientX = (x: number, elementWidth = 0): number =>
    isLeftHanded ? width - x - elementWidth : x;

  // Center X position for a given fret
  const getFretX = (fret: number): number => {
    if (fret === 0) return orientX(DIM.PADDING + DIM.NUT_WIDTH / 2);
    return orientX(DIM.PADDING + DIM.NUT_WIDTH + (fret - 0.5) * DIM.FRET_SPACING);
  };

  // Start scrolled to the nut (right edge when left-handed). Runs before the
  // auto-scroll effect below, which then follows any active notes.
  useLayoutEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    container.scrollLeft = isLeftHanded ? container.scrollWidth : 0;
  }, [isLeftHanded, isMobile, neckView]);

  // Auto-scroll to keep active frets visible when voicing or scale position changes
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    // Get all active fret positions (non-null, non-zero for more useful centering)
    const activeFrets = Object.values(guitarStringState).filter(
      (fret): fret is number => fret !== null && fret > 0
    );

    // Also include highlighted notes (for scale display)
    // but not background notes, which would pull the view away from the chord
    const highlightedFrets = (highlightedNotes || [])
      .filter((n) => n.fret > 0 && !n.emphasis && !n.keepsView)
      .map((n) => n.fret);

    const melodyFrets = melodyTag && melodyTag.fret > 0 && !melodyTag.keepsView ? [melodyTag.fret] : [];
    const allActiveFrets = [...activeFrets, ...highlightedFrets, ...melodyFrets];

    if (allActiveFrets.length === 0) return;

    // Find the bounds of the voicing/scale position
    const minFret = Math.min(...allActiveFrets);
    const maxFret = Math.max(...allActiveFrets);
    const centerFret = (minFret + maxFret) / 2;

    // Scale factor from SVG units to rendered pixels
    const scrollWidth = container.scrollWidth;
    const containerWidth = container.clientWidth;

    // Only proceed if there's actual overflow (mobile)
    if (scrollWidth <= containerWidth) return;

    const scale = scrollWidth / width;

    // Calculate on-screen left/right bounds (the higher fret is leftmost when left-handed)
    const minFretX = getFretX(minFret) * scale;
    const maxFretX = getFretX(maxFret) * scale;
    const leftX = Math.min(minFretX, maxFretX);
    const rightX = Math.max(minFretX, maxFretX);

    // Current visible bounds with margin (don't scroll if voicing is comfortably visible)
    const margin = 60; // px margin before triggering scroll
    const visibleLeft = container.scrollLeft + margin;
    const visibleRight = container.scrollLeft + containerWidth - margin;

    // Check if voicing is already within visible bounds
    const isVisible = leftX >= visibleLeft && rightX <= visibleRight;

    if (!isVisible) {
      // Calculate target scroll position to center the voicing
      const centerX = getFretX(centerFret) * scale;
      const targetScroll = centerX - containerWidth / 2;

      container.scrollTo({
        left: Math.max(0, targetScroll),
        behavior: 'smooth',
      });
    }
  }, [guitarStringState, highlightedNotes, melodyTag, isLeftHanded, neckView]);

  // Suppress click when touch was a scroll drag (click fires after touchend on mobile)
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let startX = 0;
    let wasDragged = false;

    const onTouchStart = (e: TouchEvent) => {
      startX = e.touches[0].clientX;
      wasDragged = false;
    };

    const onTouchMove = (e: TouchEvent) => {
      const dx = e.touches[0].clientX - startX;
      if (Math.abs(dx) > 5) {
        wasDragged = true;
      }
    };

    const onClick = (e: MouseEvent) => {
      if (wasDragged) {
        e.stopPropagation();
        e.preventDefault();
        wasDragged = false;
      }
    };

    container.addEventListener('touchstart', onTouchStart, { passive: true });
    container.addEventListener('touchmove', onTouchMove, { passive: true });
    container.addEventListener('click', onClick, { capture: true });

    return () => {
      container.removeEventListener('touchstart', onTouchStart);
      container.removeEventListener('touchmove', onTouchMove);
      container.removeEventListener('click', onClick, { capture: true });
    };
  }, []);

  // SVG height (extra 4px bottom padding for fret numbers)
  const height = DIM.PADDING * 2 + (STRING_COUNT - 1) * DIM.STRING_SPACING + 4;

  // Y position for a given string (0 = Low E at bottom visually)
  const getStringY = (stringIndex: number): number => {
    return DIM.PADDING + (STRING_COUNT - 1 - stringIndex) * DIM.STRING_SPACING;
  };

  // Handle click on a fret position
  const handleFretClick = (stringIndex: StringIndex, fret: number) => {
    if (!interactive) return;

    const currentFret = guitarStringState[stringIndex];
    if (currentFret === fret) {
      // Toggle off - just call onFretClick (parent handles clearing)
      onFretClick?.(stringIndex, -1); // -1 signals clear
    } else {
      onFretClick?.(stringIndex, fret);
      onFretPlay?.(stringIndex, fret);
    }
  };

  // Render fret lines
  const renderFrets = () => {
    const frets = [];

    // Nut (fret 0) - thicker, bone colored
    frets.push(
      <rect
        key="nut"
        x={orientX(DIM.PADDING, DIM.NUT_WIDTH + 2)}
        y={DIM.PADDING - 5}
        width={DIM.NUT_WIDTH + 2}
        height={height - DIM.PADDING * 2 + 10}
        fill={COLORS.fretboard.nut}
        rx={2}
      />
    );

    // Regular frets
    for (let i = 1; i <= FRET_COUNT; i++) {
      const x = DIM.PADDING + DIM.NUT_WIDTH + i * DIM.FRET_SPACING;
      frets.push(
        <rect
          key={`fret-${i}`}
          x={orientX(x - DIM.FRET_WIDTH / 2, DIM.FRET_WIDTH)}
          y={DIM.PADDING - 2}
          width={DIM.FRET_WIDTH}
          height={height - DIM.PADDING * 2 + 4}
          fill={COLORS.fretboard.fret}
        />
      );
    }

    return frets;
  };

  // Render position markers (dots) - now darker/inset
  const renderMarkers = () => {
    const markers = [];
    const centerY = height / 2;

    for (const fret of MARKER_FRETS) {
      if (fret > FRET_COUNT) continue;

      const x = getFretX(fret);

      if (DOUBLE_MARKER_FRETS.includes(fret as typeof DOUBLE_MARKER_FRETS[number])) {
        markers.push(
          <circle
            key={`marker-${fret}-1`}
            cx={x}
            cy={centerY - DIM.STRING_SPACING}
            r={DIM.MARKER_RADIUS}
            fill={COLORS.fretboard.marker}
          />,
          <circle
            key={`marker-${fret}-2`}
            cx={x}
            cy={centerY + DIM.STRING_SPACING}
            r={DIM.MARKER_RADIUS}
            fill={COLORS.fretboard.marker}
          />
        );
      } else {
        markers.push(
          <circle
            key={`marker-${fret}`}
            cx={x}
            cy={centerY}
            r={DIM.MARKER_RADIUS}
            fill={COLORS.fretboard.marker}
          />
        );
      }
    }

    return markers;
  };

  // Render strings with varying thickness
  const renderStrings = () => {
    const strings = [];

    for (let i = 0; i < STRING_COUNT; i++) {
      const y = getStringY(i);
      const thickness = STRING_THICKNESS[i];

      strings.push(
        <line
          key={`string-${i}`}
          x1={DIM.PADDING}
          y1={y}
          x2={width - DIM.PADDING}
          y2={y}
          stroke={COLORS.fretboard.string}
          strokeWidth={thickness}
        />
      );
    }

    return strings;
  };

  // Render string labels (derived from current tuning)
  const renderStringLabels = () => {
    return tuning.map((noteWithOctave, i) => {
      const noteName = Note.pitchClass(noteWithOctave) || noteWithOctave;
      return (
        <text
          key={`label-${i}`}
          x={orientX(4)}
          y={getStringY(i) + DIM.LABEL_FONT_SIZE * 0.32}
          textAnchor={isLeftHanded ? 'end' : 'start'}
          fill={COLORS.ui.textMuted}
          fontSize={DIM.LABEL_FONT_SIZE}
          fontFamily="monospace"
        >
          {noteName}
        </text>
      );
    });
  };

  // Render fret numbers (skip 0 - users learn to tap the nut)
  const renderFretNumbers = () => {
    const numbers = [];
    for (let fret = 1; fret <= FRET_COUNT; fret++) {
      const x = getFretX(fret);
      numbers.push(
        <text
          key={`fretnum-${fret}`}
          x={x}
          y={height - 2}
          textAnchor="middle"
          fill={COLORS.ui.textMuted}
          fontSize={DIM.LABEL_FONT_SIZE}
          fontFamily="monospace"
        >
          {fret}
        </text>
      );
    }
    return numbers;
  };

  // Render clickable areas
  const renderClickAreas = () => {
    if (!interactive) return null;

    const areas = [];

    for (let stringIndex = 0; stringIndex < STRING_COUNT; stringIndex++) {
      for (let fret = 0; fret <= FRET_COUNT; fret++) {
        const x = getFretX(fret);
        const y = getStringY(stringIndex);

        areas.push(
          <circle
            key={`click-${stringIndex}-${fret}`}
            cx={x}
            cy={y}
            r={DIM.DOT_RADIUS + 2}
            fill="transparent"
            className={styles.clickArea}
            onClick={() => handleFretClick(stringIndex as StringIndex, fret)}
          />
        );
      }
    }

    return areas;
  };

  // Render active notes with glow effects
  const renderActiveNotes = () => {
    const notes = [];

    for (let stringIndex = 0; stringIndex < STRING_COUNT; stringIndex++) {
      const fret = guitarStringState[stringIndex as StringIndex];
      if (fret === null) continue;

      const x = getFretX(fret);
      const y = getStringY(stringIndex);
      const fullNote = getNoteAtPosition(stringIndex, fret, tuning);
      const noteName = getNoteName(fullNote);

      // Determine color and interval label based on semitone distance from root
      let color: string = COLORS.intervals.extension;
      let semitones = -1;
      let intervalLabel = '';

      // Map semitones to interval degree labels
      const getIntervalLabel = (semi: number): string => {
        const labels: Record<number, string> = {
          0: 'R',
          1: '♭2',
          2: '2',
          3: '♭3',
          4: '3',
          5: '4',
          6: '♭5',
          7: '5',
          8: '♯5',
          9: '6',
          10: '♭7',
          11: '7',
        };
        return labels[semi] ?? String(semi);
      };

      if (rootNote) {
        const rootMidi = Note.midi(rootNote + '4') || 60;
        const noteMidi = Note.midi(fullNote) || 60;
        semitones = (noteMidi - rootMidi + 120) % 12;
        intervalLabel = getIntervalLabel(semitones);

        if (semitones === 0) {
          color = COLORS.intervals.root;
        } else if (semitones === 3 || semitones === 4) {
          color = COLORS.intervals.third;
        } else if (semitones === 7) {
          color = COLORS.intervals.fifth;
        } else if (semitones === 10 || semitones === 11) {
          color = COLORS.intervals.seventh;
        }
      } else {
        color = COLORS.ui.primary;
      }

      notes.push(
        <g key={`note-${stringIndex}-${fret}`} style={{ pointerEvents: 'none' }}>
          <circle
            cx={x}
            cy={y}
            r={DIM.DOT_RADIUS}
            fill={color}
            className={styles.noteDot}
          />
          <text
            x={x}
            y={y + DIM.NOTE_FONT_SIZE * 0.36}
            textAnchor="middle"
            fill="#fff"
            fontSize={DIM.NOTE_FONT_SIZE}
            fontWeight="bold"
            fontFamily="monospace"
          >
            {displayMode === 'notes' || semitones === -1
              ? noteName
              : intervalLabel}
          </text>
        </g>
      );
    }

    return notes;
  };

  // Render highlighted notes (for scales - multiple notes per string)
  const renderHighlightedNotes = () => {
    if (!highlightedNotes || highlightedNotes.length === 0) return null;

    return highlightedNotes.map((note, index) => {
      const x = getFretX(note.fret);
      const y = getStringY(note.stringIndex);

      // Use provided color or default based on interval
      const color = note.color || COLORS.ui.primary;

      // Display note name or interval based on mode
      const label = displayMode === 'notes' ? note.note : (note.interval || note.note);

      if (note.emphasis === 'dot') {
        return (
          <circle
            key={`highlight-${note.stringIndex}-${note.fret}-${index}`}
            cx={x}
            cy={y}
            r={DIM.DOT_RADIUS * QUIET_DOT_SCALE}
            fill={QUIET_DOT_COLOR}
            style={{ pointerEvents: 'none' }}
          />
        );
      }

      if (note.emphasis === 'ring') {
        return (
          <g key={`highlight-${note.stringIndex}-${note.fret}-${index}`} style={{ pointerEvents: 'none' }}>
            <circle
              cx={x}
              cy={y}
              r={DIM.DOT_RADIUS * RING_SCALE}
              fill={COLORS.fretboard.background}
              stroke={color}
              strokeWidth={DIM.DOT_RADIUS * 0.16}
            />
            <text
              x={x}
              y={y + DIM.NOTE_FONT_SIZE * 0.32}
              textAnchor="middle"
              fill="#fff"
              fontSize={DIM.NOTE_FONT_SIZE * 0.88}
              fontWeight="bold"
              fontFamily="monospace"
            >
              {label}
            </text>
          </g>
        );
      }

      return (
        <g key={`highlight-${note.stringIndex}-${note.fret}-${index}`} style={{ pointerEvents: 'none' }}>
          <circle
            cx={x}
            cy={y}
            r={DIM.DOT_RADIUS}
            fill={color}
            className={styles.noteDot}
          />
          <text
            x={x}
            y={y + DIM.NOTE_FONT_SIZE * 0.36}
            textAnchor="middle"
            fill="#fff"
            fontSize={DIM.NOTE_FONT_SIZE}
            fontWeight="bold"
            fontFamily="monospace"
          >
            {label}
          </text>
        </g>
      );
    });
  };

  // Render tour highlight indicators (pulsing rings)
  const renderTourHighlights = () => {
    if (!tourHighlights || tourHighlights.length === 0) return null;

    return tourHighlights.map((highlight, index) => {
      const x = getFretX(highlight.fret);
      const y = getStringY(highlight.string);

      return (
        <g key={`tour-highlight-${highlight.string}-${highlight.fret}-${index}`} style={{ pointerEvents: 'none' }}>
          {/* Outer pulsing ring */}
          <circle
            cx={x}
            cy={y}
            r={DIM.DOT_RADIUS + 8}
            fill="none"
            stroke={COLORS.ui.primary}
            strokeWidth={2}
            className={styles.tourHighlightRing}
          />
          {/* Inner filled circle */}
          <circle
            cx={x}
            cy={y}
            r={DIM.DOT_RADIUS}
            fill={`${COLORS.ui.primary}40`}
            stroke={COLORS.ui.primary}
            strokeWidth={2}
          />
          {/* "Tap here" indicator */}
          <text
            x={x}
            y={y + 4}
            textAnchor="middle"
            fill={COLORS.ui.primary}
            fontSize={8}
            fontWeight="bold"
            fontFamily="sans-serif"
          >
            TAP
          </text>
        </g>
      );
    });
  };

  // Render active note indicator (subtle ring for scale playback)
  const renderActiveNoteIndicator = () => {
    if (!activeNotePosition) return null;

    const x = getFretX(activeNotePosition.fret);
    const y = getStringY(activeNotePosition.stringIndex);

    return (
      <g style={{ pointerEvents: 'none' }}>
        {/* Outer ring - subtle pulse effect */}
        <circle
          cx={x}
          cy={y}
          r={DIM.DOT_RADIUS + 6}
          fill="none"
          stroke="#ffffff"
          strokeWidth={2}
          opacity={0.8}
          className={styles.activeNoteRing}
        />
        {/* Inner glow */}
        <circle
          cx={x}
          cy={y}
          r={DIM.DOT_RADIUS + 3}
          fill="none"
          stroke="#ffffff"
          strokeWidth={1}
          opacity={0.4}
        />
      </g>
    );
  };

  const renderMelodyTag = () => {
    if (!melodyTag) return null;
    const x = getFretX(melodyTag.fret);
    const y = getStringY(melodyTag.stringIndex);
    const half = DIM.DOT_RADIUS * TAG_SCALE;
    return (
      <g style={{ pointerEvents: 'none' }} data-melody-tag>
        <rect
          x={x - half}
          y={y - half}
          width={half * 2}
          height={half * 2}
          rx={DIM.DOT_RADIUS * TAG_CORNER}
          fill={TAG_FILL}
          stroke={melodyTag.chordColor ?? TAG_INK}
          strokeWidth={melodyTag.chordColor ? 3 : 2}
        />
        <text
          x={x}
          y={y + DIM.NOTE_FONT_SIZE * 0.4}
          textAnchor="middle"
          fill={TAG_INK}
          fontSize={DIM.NOTE_FONT_SIZE * TAG_SCALE}
          fontWeight="bold"
          fontFamily="monospace"
        >
          {melodyTag.note}
        </text>
      </g>
    );
  };

  return (
    <div
      className={`${styles.fretboardWrapper} ${neckView === 'scroll' ? styles.scroll : ''}`}
      data-tour={dataTour}
    >
      <div className={styles.fretboardContainer} ref={containerRef}>
        <svg
          viewBox={`0 0 ${width} ${height}`}
          preserveAspectRatio="xMidYMid meet"
          className={styles.fretboardSvg}
          style={neckSize}
        >
          {/* Background */}
          <rect
            x={orientX(DIM.PADDING + DIM.NUT_WIDTH, FRET_COUNT * DIM.FRET_SPACING)}
            y={DIM.PADDING - 10}
            width={FRET_COUNT * DIM.FRET_SPACING}
            height={height - DIM.PADDING * 2 + 20}
            fill={COLORS.fretboard.wood}
            rx={4}
          />

          {/* Position markers */}
          {renderMarkers()}

          {/* Frets */}
          {renderFrets()}

          {/* Strings */}
          {renderStrings()}

          {/* String labels */}
          {renderStringLabels()}

          {/* Fret numbers */}
          {renderFretNumbers()}

          {/* Highlighted notes (scales) */}
          {renderHighlightedNotes()}

          {/* Tour highlights (pulsing indicators for guided placement) */}
          {renderTourHighlights()}

          {/* Active notes (clicked notes, render on top) */}
          {renderActiveNotes()}

          {/* Active note indicator (scale playback highlighting) */}
          {renderActiveNoteIndicator()}

          {/* Melody note */}
          {renderMelodyTag()}

          {/* Clickable areas */}
          {renderClickAreas()}
        </svg>
      </div>
      {/* Scroll hint gradient, shown in the scroll view */}
      <div className={`${styles.scrollHint} ${isLeftHanded ? styles.scrollHintLeft : ''}`} />
    </div>
  );
}
