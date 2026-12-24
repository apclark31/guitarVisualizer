/**
 * HarmonyScalePanel - Scale overlay options as a LibrarySheet tab panel
 *
 * Changes apply straight away so they can be tried against the chord on the neck.
 */

import { SegmentedSetting } from '../../../../shared/components/SegmentedSetting/SegmentedSetting';
import { useSharedStore } from '../../../../shared/store';
import { OVERLAY_SCALES, resolveOverlayScale } from '../../lib/scale-overlay';
import { useHarmonyStore } from '../../store/useHarmonyStore';
import styles from './HarmonyScalePanel.module.css';

export function HarmonyScalePanel() {
  const keyContext = useSharedStore((state) => state.keyContext);
  const overlay = useHarmonyStore((state) => state.scaleOverlay);
  const setScaleOverlay = useHarmonyStore((state) => state.setScaleOverlay);

  if (!keyContext) {
    return <p className={styles.empty}>Choose a key first, then its scales will show up here.</p>;
  }

  return (
    <div className={styles.panel}>
      <SegmentedSetting
        label="Scale behind the chord"
        value={overlay.isOn ? 'on' : 'off'}
        options={[
          { value: 'off', label: 'Off' },
          { value: 'on', label: 'On' },
        ]}
        onChange={(value) => setScaleOverlay({ isOn: value === 'on' })}
      />
      <SegmentedSetting
        label={`Scale in ${keyContext.root}`}
        value={resolveOverlayScale(keyContext.type, overlay.scaleType).type}
        options={OVERLAY_SCALES[keyContext.type].map(({ type, label }) => ({ value: type, label }))}
        onChange={(scaleType) => setScaleOverlay({ scaleType, isOn: true })}
      />
      <SegmentedSetting
        label="How much of the neck"
        value={overlay.range}
        options={[
          { value: 'chord', label: 'Near the chord' },
          { value: 'neck', label: 'Whole neck' },
        ]}
        onChange={(range) => setScaleOverlay({ range, isOn: true })}
      />
      <SegmentedSetting
        label="Chord tones"
        hint="Rings mark the chord's own notes elsewhere on the neck."
        value={overlay.showRings ? 'rings' : 'dots'}
        options={[
          { value: 'rings', label: 'Rings' },
          { value: 'dots', label: 'Plain dots' },
        ]}
        onChange={(value) => setScaleOverlay({ showRings: value === 'rings', isOn: true })}
      />
    </div>
  );
}
