/**
 * SongTimeline - Melody and chords as two lanes on one scrolling timeline
 *
 * Fits the header zone every mode shares, so the neck never moves. A lane on its own fills
 * the height with bigger cards. With the neck hidden, the lanes stretch over its place as well.
 */

import { useCallback, useEffect, useImperativeHandle, useLayoutEffect, useRef, useState } from 'react';
import type { Ref } from 'react';
import { getNumberOffset, TAB_PAD, TIMELINE_DRAG, TIMELINE_STEP_WIDTH } from '../../config/constants';
import { useBlockDrag } from '../../hooks/useBlockDrag';
import { useShownSong } from '../../hooks/useShownSong';
import { getBarLength } from '../../lib/song-timeline';
import { SongRow } from './SongRow';
import type { SongTimelineHandle, SongViewProps } from './SongRow';
import { TabRow, TabStringNames } from './TabRow';
import type { TabOptions } from './TabRow';
import styles from './SongTimeline.module.css';

/** While playing, the song slides past this place in the view (0 = left edge, 1 = right edge) */
const PLAYHEAD_PLACE = 0.3;

/** Keep a selected note clear of the faded edges, in px */
const EDGE_ROOM = 30;
/** This close to an end counts as being there, in px */
const EDGE_CLOSE = 4;

/** How far an arrow moves, as a share of what is in view */
const PAGE = 0.8;
/** Height of a line, for mice that scroll by lines instead of pixels */
const WHEEL_LINE = 16;

interface SongTimelineProps extends SongViewProps {
  /** Takes the neck's place too */
  isTall?: boolean;
  /** Draw the song as tablature instead of blocks. Needs isTall */
  tab?: TabOptions;
  ref?: Ref<SongTimelineHandle>;
}

export function SongTimeline({ ref, isTall = false, tab, ...props }: SongTimelineProps) {
  const { song: openSong, isPlaying, openCount, onDrag } = props;
  const scrollRef = useRef<HTMLDivElement>(null);
  const playheadRef = useRef<HTMLDivElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const progressRef = useRef<HTMLDivElement>(null);
  /** Which sides have more song. The rest of the scroll position skips React, as it changes every frame */
  const [more, setMore] = useState({ before: false, after: false });
  const offset = tab ? TAB_PAD : 0;
  const stepWidth = tab?.stepWidth ?? TIMELINE_STEP_WIDTH;
  const playheadOffset = tab ? TAB_PAD + getNumberOffset(stepWidth) : 0;

  const updateScroll = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    const end = el.scrollWidth - el.clientWidth;
    const before = end > 1 && el.scrollLeft > EDGE_CLOSE;
    const after = end > 1 && el.scrollLeft < end - EDGE_CLOSE;
    setMore((was) => (was.before === before && was.after === after ? was : { before, after }));
    const bar = progressRef.current;
    if (!bar) return;
    bar.style.left = `${(el.scrollLeft / el.scrollWidth) * 100}%`;
    bar.style.width = `${(el.clientWidth / el.scrollWidth) * 100}%`;
  }, []);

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
  }, [openCount]);

  // The song or the screen got wider or narrower
  useEffect(() => {
    const observer = new ResizeObserver(updateScroll);
    if (scrollRef.current) observer.observe(scrollRef.current);
    if (gridRef.current) observer.observe(gridRef.current);
    return () => observer.disconnect();
  }, [updateScroll]);

  // Tab gets wider while editing. What was in view stays there
  const lastStepRef = useRef(stepWidth);
  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (el && lastStepRef.current !== stepWidth) el.scrollLeft *= stepWidth / lastStepRef.current;
    lastStepRef.current = stepWidth;
  }, [stepWidth]);

  // Keep the selected note or chord in view while editing
  useEffect(() => {
    const el = scrollRef.current;
    if (!el || isPlaying || isDragging || selectedStart === undefined || selectedEnd === undefined) return;
    const left = offset + selectedStart * stepWidth;
    const right = offset + selectedEnd * stepWidth;
    if (left < el.scrollLeft + EDGE_ROOM || right > el.scrollLeft + el.clientWidth - EDGE_ROOM) {
      el.scrollTo({ left: left - el.clientWidth / 2, behavior: 'smooth' });
    }
  }, [selectedStart, selectedEnd, isPlaying, isDragging, offset, stepWidth]);

  useImperativeHandle(ref, () => ({
    setPosition: (position) => {
      const playhead = playheadRef.current;
      const el = scrollRef.current;
      if (!playhead || !el) return;
      playhead.hidden = position === null;
      if (position === null) return;
      const x = playheadOffset + position * stepWidth;
      playhead.style.transform = `translateX(${x}px)`;
      // What comes next stays in the same place. Near the ends the playhead moves instead
      el.scrollLeft = x - el.clientWidth * PLAYHEAD_PLACE;
    },
  }), [playheadOffset, stepWidth]);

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

  const { before: fadeLeft, after: fadeRight } = more;
  const canScroll = fadeLeft || fadeRight;

  return (
    <div className={`${styles.timeline} ${shown.isSingle ? styles.single : ''} ${isTall ? styles.tall : ''}`}>
      {tab && <TabStringNames shown={shown} tab={tab} />}
      <div
        ref={scrollRef}
        className={`${styles.scroller} ${canScroll ? styles.canScroll : ''} ${fadeLeft && !tab ? styles.fadeLeft : ''} ${fadeRight ? styles.fadeRight : ''}`}
        onScroll={updateScroll}
        onPointerDown={startPan}
        onClickCapture={swallowClick}
      >
        <div
          ref={gridRef}
          className={`${styles.grid} ${isDragging ? styles.dragging : ''}`}
          style={{ width: offset + songLength * stepWidth, ...(frozen ? { marginLeft: frozen.left } : {}) }}
        >
          {tab
            ? <TabRow {...props} shown={shown} length={songLength} tab={tab} />
            : <SongRow {...props} shown={shown} length={songLength} drag={drag} startDrag={startDrag} />}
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
      <div className={styles.progress} hidden={!canScroll} aria-hidden="true">
        <div ref={progressRef} />
      </div>
    </div>
  );
}
