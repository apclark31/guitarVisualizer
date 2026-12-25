/**
 * useHarmonyLibraryTabs - Harmony's Library: [Songs, Chords, Key, Scale, Tuning]
 */

import { HarmonyChordPanel } from './HarmonyChordPanel';
import { HarmonyScalePanel } from './HarmonyScalePanel';
import { SongsPanel } from './SongsPanel';
import { KeyPanel } from '../../../../shared/components/LibrarySheet/panels/KeyPanel';
import { TuningPanel } from '../../../../shared/components/LibrarySheet/panels/TuningPanel';
import type { LibraryTab } from '../../../../shared/components/LibrarySheet';
import type { KeyContext } from '../../../../shared/types';

interface UseHarmonyLibraryTabsOptions {
  /** What choosing a chord does, e.g. "Add" or "Change G" */
  chordActionLabel: string;
  onChooseChord: (root: string, quality: string) => void;
  playNotes: (notes: string[]) => Promise<void>;
  onSelectKey: (key: KeyContext) => void;
  /** A song always has a key */
  canClearKey: boolean;
  onSelectTuning: (tuning: string[], name: string) => void;
}

export function useHarmonyLibraryTabs({
  chordActionLabel, onChooseChord, playNotes, onSelectKey, canClearKey, onSelectTuning,
}: UseHarmonyLibraryTabsOptions): LibraryTab[] {
  return [
    { id: 'songs', label: 'Songs', render: () => <SongsPanel /> },
    {
      id: 'library',
      label: 'Chords',
      render: () => <HarmonyChordPanel actionLabel={chordActionLabel} onInsert={onChooseChord} playNotes={playNotes} />,
    },
    { id: 'key', label: 'Key', render: () => <KeyPanel onSelect={onSelectKey} canClear={canClearKey} /> },
    { id: 'scale', label: 'Scale', render: () => <HarmonyScalePanel /> },
    { id: 'tuning', label: 'Tuning', render: () => <TuningPanel onSelectTuning={onSelectTuning} /> },
  ];
}
