/**
 * useTabHotkeys - Editing tablature from the keyboard, like a MIDI editor
 *
 * The list for people is in SettingsDrawer. Off while typing somewhere, and while a panel is open.
 */

import { useEffect, useRef } from 'react';
import { FRET_COUNT } from '../../../shared/config/constants';
import type { LaneEditorProps } from '../components/song/LaneEditor';
import { useSongStore } from '../store/useSongStore';
import type { useTabEditing } from './useTabEditing';

/** Two digits within this time are one fret, in ms */
const TWO_DIGITS_MS = 900;
const LENGTHS = [1, 2, 3, 4, 6, 8, 12, 16] as const;

interface UseTabHotkeysOptions {
  isOn: boolean;
  tab: ReturnType<typeof useTabEditing>;
  editor: LaneEditorProps | null;
  togglePlay: () => void;
  onInsert: () => void;
  onUndo: () => void;
  onRedo: () => void;
}

export function useTabHotkeys(options: UseTabHotkeysOptions) {
  const optionsRef = useRef(options);
  useEffect(() => {
    optionsRef.current = options;
  });
  const typedRef = useRef<{ digit: string; time: number; isNew: boolean } | null>(null);

  const { isOn } = options;
  useEffect(() => {
    if (!isOn) return;

    const typeDigit = (digit: string) => {
      const { tab } = optionsRef.current;
      const { slot, beginEdit, undo } = useSongStore.getState();
      const typed = typedRef.current;
      const now = performance.now();
      const both = typed && now - typed.time < TWO_DIGITS_MS ? Number(typed.digit + digit) : null;
      if (typed && both !== null && both <= FRET_COUNT) {
        typedRef.current = null;
        // The first digit already added a note and moved on, so take that back
        if (typed.isNew) undo();
        // After the undo above has been drawn, so this goes in the same place
        requestAnimationFrame(() => optionsRef.current.tab.setFret(both));
        return;
      }
      if (!slot) beginEdit();
      typedRef.current = { digit, time: now, isNew: slot !== null };
      tab.setFret(Number(digit));
    };

    const onKeyDown = (event: KeyboardEvent) => {
      const { target, key } = event;
      const { tab, editor, togglePlay, onInsert, onUndo, onRedo } = optionsRef.current;
      if (event.defaultPrevented || event.altKey) return;
      if (target instanceof HTMLElement && target.closest('input, textarea, select, [contenteditable], [role="dialog"], aside')) return;
      if (document.querySelector('[role="dialog"], aside[aria-label="Settings"]:not([inert])')) return;
      // A focused button keeps its own keys
      if ((key === 'Enter' || key === ' ') && target instanceof HTMLElement && target.closest('button, a, summary')) return;

      const { focus, slot, isPlaying, beginEdit, saveEdit, cancelEdit } = useSongStore.getState();
      const run = (action: () => void) => {
        event.preventDefault();
        action();
      };

      if (event.metaKey || event.ctrlKey) {
        if (key.toLowerCase() === 'z') run(event.shiftKey ? onRedo : onUndo);
        return;
      }
      if (key === ' ') return run(togglePlay);
      if (focus !== 'melody' || isPlaying) return;

      if (/^\d$/.test(key)) return run(() => typeDigit(key));
      typedRef.current = null;
      const isInEdit = tab.isInEdit;
      switch (key) {
        case 'Enter':
          if (slot) return run(() => tab.moveAlong(-1));
          return run(isInEdit ? saveEdit : beginEdit);
        case 'Escape':
          if (isInEdit) return run(cancelEdit);
          if (slot) return run(() => tab.moveAlong(-1));
          return;
        case 'ArrowUp':
        case 'ArrowDown':
          return run(() => {
            if (!slot) beginEdit();
            tab.moveString(key === 'ArrowUp' ? 1 : -1);
          });
        case 'ArrowLeft':
        case 'ArrowRight': {
          const direction = key === 'ArrowRight' ? 1 : -1;
          return run(() => (isInEdit ? tab.moveFret(direction) : tab.moveAlong(direction)));
        }
        case '+':
        case '=':
        case '-':
          if (slot) return;
          return run(() => {
            beginEdit();
            tab.moveFret(key === '-' ? -1 : 1);
          });
        case '[':
        case ']': {
          if (!editor) return;
          const at = LENGTHS.findIndex((length) => length >= editor.length);
          const next = LENGTHS[at + (key === ']' ? 1 : -1)];
          return next ? run(() => editor.onLength(next)) : undefined;
        }
        case 'n':
        case 'N':
          return run(onInsert);
        case 'Delete':
        case 'Backspace':
          return editor?.canDelete ? run(editor.onDelete) : undefined;
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [isOn]);
}
