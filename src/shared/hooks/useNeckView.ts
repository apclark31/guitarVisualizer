import { useSharedStore } from '../store/useSharedStore';
import type { NeckView } from '../types';
import { useIsMobile } from './useIsMobile';

/** The neck size in use: the remembered choice, or scrolling on phones. Null is desktop's automatic size. */
export function useNeckView(): NeckView | null {
  const chosen = useSharedStore((state) => state.neckView);
  const isMobile = useIsMobile();
  return chosen ?? (isMobile ? 'scroll' : null);
}
