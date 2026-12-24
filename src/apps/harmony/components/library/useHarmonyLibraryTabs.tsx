/**
 * useHarmonyLibraryTabs - Tab configuration for Harmony mode Library
 *
 * Progression: [Chords, Presets, Key, Scale, Tuning]. Explorer: [Melodies, Key, Scale, Tuning].
 */

import { HarmonyChordPanel } from './HarmonyChordPanel';
import { HarmonyPresetsPanel } from './HarmonyPresetsPanel';
import { HarmonyScalePanel } from './HarmonyScalePanel';
import { HarmonyViewSwitch } from './HarmonyViewSwitch';
import { MelodiesPanel } from './MelodiesPanel';
import { KeyPanel } from '../../../../shared/components/LibrarySheet/panels/KeyPanel';
import { TuningPanel } from '../../../../shared/components/LibrarySheet/panels/TuningPanel';
import type { LibraryTab } from '../../../../shared/components/LibrarySheet';
import type { KeyContext } from '../../../../shared/types';

interface UseHarmonyLibraryTabsOptions {
  onInsertChord: (root: string, quality: string) => void;
  playNotes: (notes: string[]) => Promise<void>;
  onSelectTuning: (tuning: string[], name: string) => void;
  activePresetId: string | null;
  onSelectPreset: (presetId: string) => void;
}

export function useHarmonyLibraryTabs({
  onInsertChord,
  playNotes,
  onSelectTuning,
  activePresetId,
  onSelectPreset,
}: UseHarmonyLibraryTabsOptions): LibraryTab[] {
  return withViewSwitch([
    {
      id: 'library',
      label: 'Chords',
      render: () => <HarmonyChordPanel onInsert={onInsertChord} playNotes={playNotes} />,
    },
    {
      id: 'presets',
      label: 'Presets',
      render: () => (
        <HarmonyPresetsPanel
          activePresetId={activePresetId}
          onSelectPreset={onSelectPreset}
        />
      ),
    },
    ...getSharedTabs({ onSelectTuning }),
  ]);
}

interface UseExplorerLibraryTabsOptions {
  onSelectKey: (key: KeyContext) => void;
  canClearKey: boolean;
  onSelectTuning: (tuning: string[], name: string) => void;
}

/** The Explorer's tabs: its own list first, then the same ones as the Progression view */
export function useExplorerLibraryTabs(options: UseExplorerLibraryTabsOptions): LibraryTab[] {
  return withViewSwitch([
    { id: 'melodies', label: 'Melodies', render: () => <MelodiesPanel /> },
    ...getSharedTabs(options),
  ]);
}

/** Tabs that are the same in both views */
function getSharedTabs({ onSelectKey, canClearKey, onSelectTuning }: {
  canClearKey?: boolean;
  onSelectKey?: (key: KeyContext) => void;
  onSelectTuning: (tuning: string[], name: string) => void;
}): LibraryTab[] {
  return [
    { id: 'key', label: 'Key', render: () => <KeyPanel onSelect={onSelectKey} canClear={canClearKey} /> },
    { id: 'scale', label: 'Scale', render: () => <HarmonyScalePanel /> },
    { id: 'tuning', label: 'Tuning', render: () => <TuningPanel onSelectTuning={onSelectTuning} /> },
  ];
}

/** The sheet looks the same whichever button opened it */
function withViewSwitch(tabs: LibraryTab[]): LibraryTab[] {
  return tabs.map((tab) => ({
    ...tab,
    render: () => (
      <>
        <HarmonyViewSwitch />
        {tab.render()}
      </>
    ),
  }));
}
