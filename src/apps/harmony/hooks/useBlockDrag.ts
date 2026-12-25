/**
 * useBlockDrag - Drag blocks to move them, or their right edge to stretch them
 *
 * A mouse can drag any block. A finger can only drag the selected one, as swiping anywhere else
 * has to scroll. Shows the result while dragging and hands it over on release, so one drag is
 * one step to undo.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { MouseEvent, PointerEvent as ReactPointerEvent, RefObject } from 'react';
import { TIMELINE_DRAG } from '../config/constants';
import { applyDrag } from '../lib/block-drag';
import type { BlockDrag } from '../lib/block-drag';
import type { Lane, Song } from '../types/song';

export type StartDrag = (
  event: ReactPointerEvent, lane: Lane, id: string, mode: BlockDrag['mode'], isSelected: boolean
) => void;

interface UseBlockDragOptions<T> {
  song: Song;
  /** Stays on screen for the whole drag, unlike the block, which can move to another row */
  surfaceRef: RefObject<HTMLElement | null>;
  isDisabled: boolean;
  /** The time under a point on the screen */
  getTime: (x: number, y: number) => number;
  /** Called every frame, to scroll along when the pointer is near a side */
  onHold: (x: number, y: number) => void;
  /** Sizes to keep during the drag, so nothing jumps while the song gets longer or shorter */
  measure: () => T;
  onDrop: (drag: BlockDrag) => void;
}

export function useBlockDrag<T>({ song, surfaceRef, isDisabled, getTime, onHold, measure, onDrop }: UseBlockDragOptions<T>) {
  const [active, setActive] = useState<{ drag: BlockDrag; frozen: T } | null>(null);
  const cleanUpRef = useRef<(() => void) | null>(null);
  const hasDraggedRef = useRef(false);

  useEffect(() => () => cleanUpRef.current?.(), []);

  const start: StartDrag = (event, lane, id, mode, isSelected) => {
    hasDraggedRef.current = false;
    const isAllowed = event.pointerType === 'mouse' ? event.button === 0 : isSelected;
    if (isDisabled || !isAllowed || cleanUpRef.current) return;
    event.stopPropagation();

    const { pointerId, clientX: startX, clientY: startY } = event;
    const startTime = getTime(startX, startY);
    const frozen = measure();
    let x = startX;
    let y = startY;
    let frame = 0;
    let drag: BlockDrag | null = null;

    const update = () => {
      const by = getTime(x, y) - startTime;
      if (drag?.by === by) return;
      drag = { lane, id, mode, by };
      setActive({ drag, frozen });
    };
    const hold = () => {
      onHold(x, y);
      update();
      frame = requestAnimationFrame(hold);
    };
    const move = (e: PointerEvent) => {
      if (e.pointerId !== pointerId) return;
      x = e.clientX;
      y = e.clientY;
      if (!drag) {
        if (Math.hypot(x - startX, y - startY) < TIMELINE_DRAG.THRESHOLD) return;
        hasDraggedRef.current = true;
        surfaceRef.current?.setPointerCapture(pointerId);
        frame = requestAnimationFrame(hold);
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

  return { drag, frozen: active?.frozen ?? null, preview, start, swallowClick };
}
