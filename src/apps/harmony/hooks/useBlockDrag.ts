/**
 * useBlockDrag - Drag blocks to move them, or their right edge to stretch them
 *
 * Dragging scrolls, with a finger or a mouse, wherever it starts. Press and hold picks a block up.
 * Only a mouse on the handle stretches right away. The browser scrolls for a finger; for a mouse
 * that happens here. Shows the result while dragging and hands it over on release, so one drag is
 * one step to undo.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { MouseEvent, PointerEvent as ReactPointerEvent, RefObject } from 'react';
import { TIMELINE_DRAG } from '../config/constants';
import { applyDrag } from '../lib/block-drag';
import type { BlockDrag } from '../lib/block-drag';
import type { Lane, Song } from '../types/song';

export type StartDrag = (
  event: ReactPointerEvent, lane: Lane, id: string, mode: BlockDrag['mode']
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
  /** A block is picked up, so the page must not scroll */
  const isHoldingRef = useRef(false);

  useEffect(() => () => cleanUpRef.current?.(), []);

  const keepStill = useCallback((e: TouchEvent) => {
    if (isHoldingRef.current && e.cancelable) e.preventDefault();
  }, []);

  // Safari only lets a touch be kept from scrolling by a listener that was there before it began
  useEffect(() => {
    const surface = surfaceRef.current;
    if (!surface) return;
    // Android opens a menu on a long press
    const noMenu = (e: Event) => {
      if (cleanUpRef.current) e.preventDefault();
    };
    surface.addEventListener('touchmove', keepStill, { passive: false });
    surface.addEventListener('contextmenu', noMenu);
    return () => {
      surface.removeEventListener('touchmove', keepStill);
      surface.removeEventListener('contextmenu', noMenu);
    };
  }, [surfaceRef, keepStill]);

  const start: StartDrag = (event, lane, id, mode) => {
    hasDraggedRef.current = false;
    const isMouse = event.pointerType === 'mouse';
    const isInstant = isMouse && mode === 'stretch';
    if (isDisabled || (isMouse && event.button !== 0) || cleanUpRef.current) return;
    // Otherwise a mouse can still turn out to be scrolling, see startPan
    if (isInstant || !isMouse) event.stopPropagation();

    const { pointerId, clientX: startX, clientY: startY } = event;
    // A block that moves to another row is drawn anew. The touch stays with the old element, which
    // is no longer inside the surface
    const pressed = event.target as HTMLElement;
    pressed.addEventListener('touchmove', keepStill, { passive: false });
    let startTime = 0;
    let frozen: T;
    let isPickedUp = false;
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
    const follow = () => {
      onHold(x, y);
      update();
      frame = requestAnimationFrame(follow);
    };
    const pickUp = () => {
      isPickedUp = true;
      // Measured now, as the timeline can have scrolled since the press
      startTime = getTime(startX, startY);
      frozen = measure();
    };
    const holdTimer = isInstant ? undefined : setTimeout(() => {
      pickUp();
      isHoldingRef.current = true;
      // Lifts the block, to show it can be moved now
      setActive({ drag: { lane, id, mode, by: 0 }, frozen });
    }, TIMELINE_DRAG.HOLD_MS);
    const move = (e: PointerEvent) => {
      if (e.pointerId !== pointerId) return;
      x = e.clientX;
      y = e.clientY;
      if (!drag) {
        if (Math.hypot(x - startX, y - startY) < TIMELINE_DRAG.THRESHOLD) return;
        if (!isPickedUp) {
          // Moving before the hold is up is scrolling
          if (!isInstant) {
            cleanUp();
            return;
          }
          pickUp();
        }
        hasDraggedRef.current = true;
        surfaceRef.current?.setPointerCapture(pointerId);
        frame = requestAnimationFrame(follow);
      }
      update();
    };
    const cleanUp = () => {
      clearTimeout(holdTimer);
      pressed.removeEventListener('touchmove', keepStill);
      cancelAnimationFrame(frame);
      isHoldingRef.current = false;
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

  /** Dragging with a mouse scrolls, unless a block was picked up meanwhile */
  const startPan = (event: ReactPointerEvent<HTMLElement>) => {
    if (event.pointerType !== 'mouse' || event.button !== 0) return;
    const surface = event.currentTarget;
    const { pointerId, clientX: startX, clientY: startY } = event;
    const { scrollLeft, scrollTop } = surface;
    let isPanning = false;
    hasDraggedRef.current = false;

    const move = (e: PointerEvent) => {
      if (e.pointerId !== pointerId) return;
      if (isHoldingRef.current) {
        end();
        return;
      }
      if (!isPanning) {
        if (Math.hypot(e.clientX - startX, e.clientY - startY) < TIMELINE_DRAG.THRESHOLD) return;
        isPanning = true;
        hasDraggedRef.current = true;
        surface.setPointerCapture(pointerId);
        surface.dataset.panning = '';
      }
      surface.scrollLeft = scrollLeft - (e.clientX - startX);
      surface.scrollTop = scrollTop - (e.clientY - startY);
    };
    const end = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', end);
      window.removeEventListener('pointercancel', end);
      delete surface.dataset.panning;
      // The click comes right after, if at all
      if (isPanning) setTimeout(() => { hasDraggedRef.current = false; });
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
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

  return { drag, frozen: active?.frozen ?? null, preview, start, startPan, swallowClick };
}
