/**
 * SongTimeline - Melody and chords as two lanes on one scrolling timeline
 *
 * Fits the header zone every mode shares, so the neck never moves. A lane on its own fills
 * the height with bigger cards. With the neck hidden, the lanes stretch over its place as well.
 */

import { useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react';
import type { Ref } from 'react';
import { TIMELINE_DRAG, TIMELINE_STEP_WIDTH } from '../../config/constants';
import { useBlockDrag } from '../../hooks/useBlockDrag';
import { useShownSong } from '../../hooks/useShownSong';
import { getBarLength } from '../../lib/song-timeline';
import { SongRow } from './SongRow';
import type { SongTimelineHandle, SongViewProps } from './SongRow';
import styles from './SongTimeline.module.css';

/** Keep the playhead this far into the view (0 = left edge, 1 = right edge) */
const FOLLOW_START = 0.15;
const FOLLOW_END = 0.8;

/** Keep a selected note clear of the faded edges, in px */
const EDGE_ROOM = 30;

/** How far an arrow moves, as a share of what is in view */
const PAGE = 0.8;
/** Height of a line, for mice that scroll by lines instead of pixels */
const WHEEL_LINE = 16;

interface SongTimelineProps extends SongViewProps {
  /** Takes the neck's place too */
  isTall?: boolean;
  ref?: Ref<SongTimelineHandle>;
}

export function SongTimeline({ ref, isTall = false, ...props }: SongTimelineProps) {
  const { song: openSong, isPlaying, openCount, onDrag } = props;
  const scrollRef = useRef<HTMLDivElement>(null);
  const playheadRef = useRef<HTMLDivElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const [scroll, setScroll] = useState({ left: 0, visible: 1 });

  const updateScroll = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    setScroll({ left: el.scrollLeft / el.scrollWidth, visible: el.clientWidth / el.scrollWidth });
  }, [scrollRef]);

  const { drag, frozen, preview, start: startDrag, startPan, swallowClick } = useBlockDrag({
    song: openSong,
    surfaceRef: scrollRef,
    isDisabled: isPlaying,
    getTime: (x) => (x - (gridRef.current?.getBoundingClientRect().left ?? 0)) / TIMELINE_STEP_WIDTH,
    onHold: (x) => {
      const el = scrollRef.current;
      if (!el) return;
      const { left, right } = el.getBoundingClientRect();
      if (x > right - TIMELINE_DRAG.SCROLL_ZONE) el.scrollLeft += TIMELINE_DRAG.SCROLL_SPEED;
      else if (x < left + TIMELINE_DRAG.SCROLL_ZONE) el.scrollLeft -= TIMELINE_DRAG.SCROLL_SPEED;
    },
    measure: () => ({ left: gridRef.current?.offsetLeft ?? 0, width: gridRef.current?.offsetWidth ?? 0 }),
    onDrop: onDrag,
  });
  const isDragging = drag !== null;

  const shown = useShownSong({ ...props, preview });
  const { selectedStart, selectedEnd } = shown;
  // Room to drag past the end, and never narrower than it was
  const songLength = frozen
    ? Math.max(frozen.width / TIMELINE_STEP_WIDTH, shown.length + getBarLength(openSong.timeSignature))
    : shown.length;

  // New song: back to the start
  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollLeft = 0;
    updateScroll();
  }, [openCount, updateScroll]);

  useEffect(updateScroll, [songLength, updateScroll]);

  // Keep the selected note or chord in view while editing
  useEffect(() => {
    const el = scrollRef.current;
    if (!el || isPlaying || isDragging || selectedStart === undefined || selectedEnd === undefined) return;
    const left = selectedStart * TIMELINE_STEP_WIDTH;
    const right = selectedEnd * TIMELINE_STEP_WIDTH;
    if (left < el.scrollLeft + EDGE_ROOM || right > el.scrollLeft + el.clientWidth - EDGE_ROOM) {
      el.scrollTo({ left: left - el.clientWidth / 2, behavior: 'smooth' });
    }
  }, [selectedStart, selectedEnd, isPlaying, isDragging]);

  useEffect(() => {
    window.addEventListener('resize', updateScroll);
    return () => window.removeEventListener('resize', updateScroll);
  }, [updateScroll]);

  useImperativeHandle(ref, () => ({
    setPosition: (position) => {
      const playhead = playheadRef.current;
      const el = scrollRef.current;
      if (!playhead || !el) return;
      playhead.hidden = position === null;
      if (position === null) return;
      const x = position * TIMELINE_STEP_WIDTH;
      playhead.style.transform = `translateX(${x}px)`;
      const visibleX = x - el.scrollLeft;
      if (visibleX < 0 || visibleX > el.clientWidth * FOLLOW_END) {
        el.scrollLeft = x - el.clientWidth * FOLLOW_START;
      }
    },
  }), []);

  // Up and down on the wheel goes along the song. At either end the page scrolls as usual
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey || Math.abs(e.deltaX) >= Math.abs(e.deltaY)) return;
      const by = e.deltaMode === WheelEvent.DOM_DELTA_LINE ? e.deltaY * WHEEL_LINE : e.deltaY;
      const end = el.scrollWidth - el.clientWidth;
      if (by < 0 ? el.scrollLeft <= 0 : el.scrollLeft >= end - 1) return;
      e.preventDefault();
      el.scrollLeft += by;
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, []);

  const turnPage = (direction: 1 | -1) => {
    const el = scrollRef.current;
    el?.scrollBy({ left: direction * el.clientWidth * PAGE, behavior: 'smooth' });
  };

  const canScroll = scroll.visible < 0.999;
  const fadeLeft = canScroll && scroll.left > 0.005;
  const fadeRight = canScroll && scroll.left + scroll.visible < 0.995;

  return (
    <div className={`${styles.timeline} ${shown.isSingle ? styles.single : ''} ${isTall ? styles.tall : ''}`}>
      <div
        ref={scrollRef}
        className={`${styles.scroller} ${canScroll ? styles.canScroll : ''} ${fadeLeft ? styles.fadeLeft : ''} ${fadeRight ? styles.fadeRight : ''}`}
        onScroll={updateScroll}
        onPointerDown={startPan}
        onClickCapture={swallowClick}
      >
        <div
          ref={gridRef}
          className={`${styles.grid} ${isDragging ? styles.dragging : ''}`}
          style={{ width: songLength * TIMELINE_STEP_WIDTH, ...(frozen ? { marginLeft: frozen.left } : {}) }}
        >
          <SongRow {...props} shown={shown} length={songLength} drag={drag} startDrag={startDrag} />
          <div ref={playheadRef} className={styles.playhead} hidden />
        </div>
      </div>
      {([-1, 1] as const).map((direction) => (direction < 0 ? fadeLeft : fadeRight) && (
        <button
          key={direction}
          className={`${styles.page} ${direction < 0 ? styles.pageBack : styles.pageOn}`}
          aria-label={direction < 0 ? 'Earlier in the song' : 'Later in the song'}
          onClick={() => turnPage(direction)}
        >
          <svg viewBox="0 0 12 20" width="10" height="18" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d={direction < 0 ? 'M10 2L2 10l8 8' : 'M2 2l8 8-8 8'} />
          </svg>
        </button>
      ))}
      {canScroll && (
        <div className={styles.progress} aria-hidden="true">
          <div style={{ left: `${scroll.left * 100}%`, width: `${scroll.visible * 100}%` }} />
        </div>
      )}
    </div>
  );
}
