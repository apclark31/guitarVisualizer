/**
 * useSheetTop - Where the Library starts, so that the neck and the timeline stay in view above it
 */

import { useLayoutEffect, useState } from 'react';
import type { RefObject } from 'react';

/** The least the Library needs, in px. On a short screen it covers the bottom of the neck */
const MIN_HEIGHT = 261;

export function useSheetTop(neckRef: RefObject<HTMLElement | null>, isOpen: boolean): number {
  const [top, setTop] = useState(0);

  useLayoutEffect(() => {
    if (!isOpen) return;
    // The neck can be scrolled away. Go back to where the page was afterwards
    const { scrollY } = window;
    window.scrollTo(0, 0);
    const update = () => {
      const bottom = neckRef.current?.getBoundingClientRect().bottom ?? 0;
      setTop(Math.round(Math.min(bottom, window.innerHeight - MIN_HEIGHT)));
    };
    update();
    window.addEventListener('resize', update);
    return () => {
      window.removeEventListener('resize', update);
      window.scrollTo(0, scrollY);
    };
  }, [neckRef, isOpen]);

  return top;
}
