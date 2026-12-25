import { create } from 'zustand';
import type { HarmonyState } from '../types';

/** Display settings for Harmony. The song itself is in useSongStore */
export const useHarmonyStore = create<HarmonyState>((set, get) => ({
  scaleOverlay: { isOn: false, scaleType: null, range: 'chord', showRings: true },
  setScaleOverlay: (settings) => set({ scaleOverlay: { ...get().scaleOverlay, ...settings } }),
}));
