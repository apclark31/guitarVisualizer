/**
 * Harmony's two views each have their own address
 *
 * /harmony/ is the front door. Links shared before the views were split point there
 * and carry a key, so they keep opening the progression.
 */

export type HarmonyView = 'progressions' | 'explorer';

export const HARMONY_PATHS: Record<HarmonyView, string> = {
  progressions: '/harmony/progressions/',
  explorer: '/harmony/explorer/',
};

const STORAGE_KEY = 'fret-atlas-harmony-view';

/** The view an address asks for, or null at the front door */
export function getViewFromUrl(pathname: string, search: string): HarmonyView | null {
  const section = pathname.split('/')[2];
  if (section === 'progressions' || section === 'explorer') return section;
  return new URLSearchParams(search).has('k') ? 'progressions' : null;
}

export function loadLastView(): HarmonyView | null {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    return stored === 'progressions' || stored === 'explorer' ? stored : null;
  } catch {
    // localStorage not available
    return null;
  }
}

export function storeLastView(view: HarmonyView): void {
  try {
    localStorage.setItem(STORAGE_KEY, view);
  } catch {
    // localStorage not available
  }
}
