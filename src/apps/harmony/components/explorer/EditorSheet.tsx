/**
 * EditorSheet - On phones, the editor slides up to just below the neck
 *
 * Unlike the library, it leaves the timeline and neck in reach, so it isn't modal.
 */

import { useLayoutEffect, useState } from 'react';
import type { ReactNode, RefObject } from 'react';
import styles from './EditorSheet.module.css';

/** Always leave room for the editor, even on a very short screen */
const MIN_HEIGHT = 230;

interface EditorSheetProps {
  /** The sheet starts at the bottom edge of this element */
  belowRef: RefObject<HTMLElement | null>;
  children: ReactNode;
}

export function EditorSheet({ belowRef, children }: EditorSheetProps) {
  const [top, setTop] = useState<number | null>(null);

  useLayoutEffect(() => {
    const update = () => {
      const element = belowRef.current;
      if (!element) return;
      setTop(Math.min(element.getBoundingClientRect().bottom, window.innerHeight - MIN_HEIGHT));
    };
    window.scrollTo(0, 0);
    update();
    window.addEventListener('resize', update);
    window.addEventListener('scroll', update, { passive: true });
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('scroll', update);
    };
  }, [belowRef]);

  return (
    <div
      className={styles.sheet}
      style={top === null ? { visibility: 'hidden' } : { top }}
      role="dialog"
      aria-label="Edit melody"
    >
      {children}
    </div>
  );
}
