/**
 * SongSheet - The whole song in rows of bars, like a lead sheet
 *
 * Takes the place of both the timeline and the neck when the neck is hidden, so nothing below
 * them moves. Longer songs scroll up and down.
 */

import { useEffect, useImperativeHandle, useRef } from 'react';
import type { Ref } from 'react';
import { useIsMobile } from '../../../../shared/hooks/useIsMobile';
import { TIMELINE_DRAG } from '../../config/constants';
import { useBlockDrag } from '../../hooks/useBlockDrag';
import { useShownSong } from '../../hooks/useShownSong';
import { getBarLength } from '../../lib/song-timeline';
import { SongRow } from './SongRow';
import type { SongTimelineHandle, SongViewProps } from './SongRow';
import styles from './SongTimeline.module.css';

const BARS_PER_ROW = { phone: 2, desktop: 4 } as const;
/** Bars longer than this, like 12/8, take the room of two. In sixteenth notes */
const LONG_BAR = 16;

export function SongSheet({ ref, ...props }: SongViewProps & { ref?: Ref<SongTimelineHandle> }) {
  const { song: openSong, isPlaying, openCount, onDrag } = props;
  const isMobile = useIsMobile();
  const sheetRef = useRef<HTMLDivElement>(null);
  const playheadRef = useRef<HTMLDivElement>(null);

  const barLength = getBarLength(openSong.timeSignature);
  const bars = BARS_PER_ROW[isMobile ? 'phone' : 'desktop'];
  const rowLength = barLength * (barLength > LONG_BAR ? bars / 2 : bars);

  const getRows = () => Array.from(sheetRef.current?.querySelectorAll<HTMLElement>('[data-row]') ?? []);

  const { drag, frozen, preview, start: startDrag, startPan, swallowClick } = useBlockDrag({
    song: openSong,
    surfaceRef: sheetRef,
    isDisabled: isPlaying,
    getTime: (x, y) => {
      const rects = getRows().map((row) => row.getBoundingClientRect());
      const index = Math.max(0, rects.filter((rect) => y >= rect.top).length - 1);
      const rect = rects[index];
      return rect ? (index + Math.max(0, Math.min(1, (x - rect.left) / rect.width))) * rowLength : 0;
    },
    onHold: (_, y) => {
      const el = sheetRef.current;
      if (!el) return;
      const { top, bottom } = el.getBoundingClientRect();
      if (y > bottom - TIMELINE_DRAG.SCROLL_ZONE) el.scrollTop += TIMELINE_DRAG.SCROLL_SPEED;
      else if (y < top + TIMELINE_DRAG.SCROLL_ZONE) el.scrollTop -= TIMELINE_DRAG.SCROLL_SPEED;
    },
    measure: () => ({ rows: getRows().length }),
    onDrop: onDrag,
  });

  const shown = useShownSong({ ...props, preview });
  const { selectedStart } = shown;
  const rowCount = Math.max(Math.ceil(shown.length / rowLength), frozen?.rows ?? 0);

  useEffect(() => {
    if (sheetRef.current) sheetRef.current.scrollTop = 0;
  }, [openCount]);

  // Keep what is being edited in view
  const isDragging = drag !== null;
  const selectedRow = selectedStart === undefined ? undefined : Math.floor(selectedStart / rowLength);
  useEffect(() => {
    if (isPlaying || isDragging || selectedRow === undefined) return;
    showRow(sheetRef.current, selectedRow);
  }, [selectedRow, isPlaying, isDragging]);

  useImperativeHandle(ref, () => ({
    setPosition: (position) => {
      const playhead = playheadRef.current;
      const sheet = sheetRef.current;
      if (!playhead || !sheet) return;
      playhead.hidden = position === null;
      if (position === null) return;
      const index = Math.floor(position / rowLength);
      const row = sheet.querySelector<HTMLElement>(`[data-row="${index}"]`);
      if (!row) return;
      playhead.style.top = `${row.offsetTop}px`;
      playhead.style.height = `${row.offsetHeight}px`;
      playhead.style.transform = `translateX(${row.offsetLeft + ((position % rowLength) / rowLength) * row.offsetWidth}px)`;
      showRow(sheet, index);
    },
  }), [rowLength]);

  return (
    <div
      ref={sheetRef}
      className={`${styles.timeline} ${styles.sheet} ${shown.isSingle ? styles.single : ''} ${isDragging ? styles.dragging : ''}`}
      onPointerDown={startPan}
      onClickCapture={swallowClick}
    >
      {Array.from({ length: rowCount }, (_, row) => (
        <div key={row} data-row={row} className={styles.grid}>
          <SongRow {...props} shown={shown} from={row * rowLength} to={(row + 1) * rowLength} drag={drag} startDrag={startDrag} />
        </div>
      ))}
      <div ref={playheadRef} className={styles.playhead} hidden />
    </div>
  );
}

/** Scroll just enough to see a whole row */
function showRow(sheet: HTMLElement | null, index: number) {
  const row = sheet?.querySelector<HTMLElement>(`[data-row="${index}"]`);
  if (!sheet || !row) return;
  const bottom = row.offsetTop + row.offsetHeight;
  if (row.offsetTop < sheet.scrollTop) sheet.scrollTop = row.offsetTop;
  else if (bottom > sheet.scrollTop + sheet.clientHeight) sheet.scrollTop = bottom - sheet.clientHeight;
}
