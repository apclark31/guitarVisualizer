/**
 * SongTimeline - Melody and chords as two lanes on one scrolling timeline
 *
 * Fits the header zone every mode shares, so the neck never moves. A lane on its own fills
 * the height with bigger cards.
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

export function SongTimeline({ ref, ...props }: SongViewProps & { ref?: Ref<SongTimelineHandle> }) {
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

  const canScroll = scroll.visible < 0.999;
  const fadeLeft = canScroll && scroll.left > 0.005;
  const fadeRight = canScroll && scroll.left + scroll.visible < 0.995;

  return (
    <div className={`${styles.timeline} ${shown.isSingle ? styles.single : ''}`}>
      <div
        ref={scrollRef}
        className={`${styles.scroller} ${fadeLeft ? styles.fadeLeft : ''} ${fadeRight ? styles.fadeRight : ''}`}
        onScroll={updateScroll}
        onPointerDown={startPan}
        onClickCapture={swallowClick}
      >
        <div
          ref={gridRef}
          className={`${styles.grid} ${isDragging ? styles.dragging : ''}`}
          style={{ width: songLength * TIMELINE_STEP_WIDTH, ...(frozen ? { marginLeft: frozen.left } : {}) }}
        >
          <SongRow {...props} shown={shown} from={0} to={songLength} drag={drag} startDrag={startDrag} />
          <div ref={playheadRef} className={styles.playhead} hidden />
        </div>
      </div>
      {canScroll && (
        <div className={styles.progress} aria-hidden="true">
          <div style={{ left: `${scroll.left * 100}%`, width: `${scroll.visible * 100}%` }} />
        </div>
      )}
    </div>
  );
}
