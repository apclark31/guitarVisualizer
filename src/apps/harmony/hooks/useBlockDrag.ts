/**
 * useBlockDrag - Drag blocks on the timeline to move them, or their right edge to stretch them
 *
 * A mouse can drag any block. A finger can only drag the selected one, as swiping anywhere else
 * has to scroll the timeline. Shows the result while dragging and hands it over on release, so
 * one drag is one step to undo.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { MouseEvent, PointerEvent as ReactPointerEvent, RefObject } from 'react';
import { TIMELINE_DRAG, TIMELINE_STEP_WIDTH } from '../config/constants';
import { applyDrag } from '../lib/block-drag';
import type { BlockDrag } from '../lib/block-drag';
import type { Lane, Song } from '../types/song';

interface UseBlockDragOptions {
  song: Song;
  scrollRef: RefObject<HTMLDivElement | null>;
  gridRef: RefObject<HTMLDivElement | null>;
  isDisabled: boolean;
  onDrop: (drag: BlockDrag) => void;
}

export function useBlockDrag({ song, scrollRef, gridRef, isDisabled, onDrop }: UseBlockDragOptions) {
  /** The drag, and the grid's place and width when it began, so a longer or shorter song doesn't shift it */
  const [active, setActive] = useState<{ drag: BlockDrag; offset: number; width: number } | null>(null);
  const cleanUpRef = useRef<(() => void) | null>(null);
  const hasDraggedRef = useRef(false);

  useEffect(() => () => cleanUpRef.current?.(), []);

  const start = (event: ReactPointerEvent, lane: Lane, id: string, mode: BlockDrag['mode'], isSelected: boolean) => {
    hasDraggedRef.current = false;
    const scroller = scrollRef.current;
    const isAllowed = event.pointerType === 'mouse' ? event.button === 0 : isSelected;
    if (isDisabled || !isAllowed || !scroller || cleanUpRef.current) return;
    event.stopPropagation();

    const { pointerId, clientX: startX } = event;
    const startScroll = scroller.scrollLeft;
    const offset = gridRef.current?.offsetLeft ?? 0;
    const width = gridRef.current?.offsetWidth ?? 0;
    let x = startX;
    let frame = 0;
    let drag: BlockDrag | null = null;

    const update = () => {
      drag = { lane, id, mode, by: (x - startX + scroller.scrollLeft - startScroll) / TIMELINE_STEP_WIDTH };
      setActive({ drag, offset, width });
    };
    /** Scroll along while the pointer is held near a side */
    const follow = () => {
      const { left, right } = scroller.getBoundingClientRect();
      const speed = x > right - TIMELINE_DRAG.SCROLL_ZONE ? TIMELINE_DRAG.SCROLL_SPEED
        : x < left + TIMELINE_DRAG.SCROLL_ZONE ? -TIMELINE_DRAG.SCROLL_SPEED : 0;
      const before = scroller.scrollLeft;
      if (speed) scroller.scrollLeft += speed;
      if (scroller.scrollLeft !== before) update();
      frame = requestAnimationFrame(follow);
    };
    const move = (e: PointerEvent) => {
      if (e.pointerId !== pointerId) return;
      x = e.clientX;
      if (!drag) {
        if (Math.abs(x - startX) < TIMELINE_DRAG.THRESHOLD) return;
        hasDraggedRef.current = true;
        frame = requestAnimationFrame(follow);
      }
      update();
    };
    const cleanUp = () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', end);
      window.removeEventListener('pointercancel', cancel);
      window.removeEventListener('keydown', escape);
      cleanUpRef.current = null;
      setActive(null);
    };
    const end = (e: PointerEvent) => {
      if (e.pointerId !== pointerId) return;
      const dropped = drag;
      cleanUp();
      // The click comes right after, if at all
      setTimeout(() => { hasDraggedRef.current = false; });
      if (dropped) onDrop(dropped);
    };
    const cancel = (e: PointerEvent) => {
      if (e.pointerId === pointerId) cleanUp();
    };
    const escape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') cleanUp();
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', cancel);
    window.addEventListener('keydown', escape);
    cleanUpRef.current = cleanUp;
  };

  /** Letting go also clicks what is under the pointer, which must not select anything */
  const swallowClick = useCallback((event: MouseEvent) => {
    if (!hasDraggedRef.current) return;
    hasDraggedRef.current = false;
    event.stopPropagation();
    event.preventDefault();
  }, []);

  const drag = active?.drag ?? null;
  const preview = useMemo(() => (drag ? applyDrag(song, drag) ?? song : null), [song, drag]);

  return { drag, offset: active?.offset ?? 0, width: active?.width ?? 0, preview, start, swallowClick };
}
