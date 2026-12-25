// Harmony mode types

import type { ScaleType } from '../../scales/store/useScaleStore';

/** How the key's scale is shown behind the current chord */
export interface ScaleOverlaySettings {
  isOn: boolean;
  /** Chosen scale, or null for the key's own major or minor scale */
  scaleType: ScaleType | null;
  /** Only frets around the chord, or everything */
  range: 'chord' | 'neck';
  /** Outline the chord's own notes where they appear elsewhere */
  showRings: boolean;
}

/** Preset progression definition */
export interface Preset {
  id: string;
  name: string;
  /** Scale degrees (1-7) */
  degrees: number[];
  /** Optional description */
  description?: string;
}

/** Harmony store state */
export interface HarmonyState {
  scaleOverlay: ScaleOverlaySettings;
  setScaleOverlay: (settings: Partial<ScaleOverlaySettings>) => void;
}
