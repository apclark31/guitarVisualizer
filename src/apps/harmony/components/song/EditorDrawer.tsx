/**
 * EditorDrawer - On phones, the editor opens under the Chords | Melody tabs
 *
 * Neck, timeline and Play stay in reach, so it isn't modal. The tabs stay where they are when
 * there is room below them. On a short screen the drawer brings its own copy along and rises
 * over the position row.
 */

import { useLayoutEffect, useState } from 'react';
import type { ReactNode, RefObject } from 'react';
import styles from './EditorDrawer.module.css';

/** Room the editor needs, without and with the tabs, in px */
const EDITOR_HEIGHT = 156;
const HEIGHT_WITH_TABS = 204;

interface EditorDrawerProps {
  /** The tabs in the page */
  tabsRef: RefObject<HTMLElement | null>;
  tabs: ReactNode;
  children: ReactNode;
}

export function EditorDrawer({ tabsRef, tabs, children }: EditorDrawerProps) {
  const [place, setPlace] = useState<{ top: number; hasTabs: boolean } | null>(null);

  useLayoutEffect(() => {
    const update = () => {
      const bottom = tabsRef.current?.getBoundingClientRect().bottom ?? 0;
      const hasRoom = window.innerHeight - bottom >= EDITOR_HEIGHT;
      setPlace(hasRoom ? { top: bottom - 1, hasTabs: false } : { top: window.innerHeight - HEIGHT_WITH_TABS, hasTabs: true });
    };
    // The page behind must not slide under the drawer
    const { style } = document.documentElement;
    const { overflow } = style;
    window.scrollTo(0, 0);
    style.overflow = 'hidden';
    update();
    window.addEventListener('resize', update);
    return () => {
      style.overflow = overflow;
      window.removeEventListener('resize', update);
    };
  }, [tabsRef]);

  return (
    <div
      className={`${styles.drawer} ${place?.hasTabs ? styles.raised : ''}`}
      style={place ? { top: place.top } : { visibility: 'hidden' }}
      role="dialog"
      aria-label="Edit song"
    >
      {place?.hasTabs && <div className={styles.tabs}>{tabs}</div>}
      <div className={styles.content}>{children}</div>
    </div>
  );
}
