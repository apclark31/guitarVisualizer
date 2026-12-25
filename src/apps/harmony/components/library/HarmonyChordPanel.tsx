/**
 * HarmonyChordPanel - Chord picker for the open song
 *
 * Wraps HarmonyChordPicker content as a LibrarySheet tab panel.
 */

import { HarmonyChordPicker } from '../controls/HarmonyChordPicker';
import { useSharedStore } from '../../../../shared/store';

interface HarmonyChordPanelProps {
  actionLabel: string;
  onInsert: (root: string, quality: string) => void;
  playNotes: (notes: string[]) => Promise<void>;
}

export function HarmonyChordPanel({ actionLabel, onInsert, playNotes }: HarmonyChordPanelProps) {
  const { closeLibrary } = useSharedStore();

  const handleInsert = (root: string, quality: string) => {
    onInsert(root, quality);
    closeLibrary();
  };

  return <HarmonyChordPicker actionLabel={actionLabel} onInsert={handleInsert} playNotes={playNotes} />;
}
