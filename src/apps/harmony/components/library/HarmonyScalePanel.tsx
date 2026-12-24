/**
 * HarmonyScalePanel - Scale overlay options as a LibrarySheet tab panel
 *
 * Built from the same pieces as the other tabs: the In Key / All Chords toggle and
 * the Tuning list. Changes apply straight away so they can be tried against the
 * chord on the neck.
 */

import { useSharedStore } from '../../../../shared/store';
import { getScale } from '../../../scales/lib/scale-data';
import { OVERLAY_SCALES, resolveOverlayScale } from '../../lib/scale-overlay';
import { useHarmonyStore } from '../../store/useHarmonyStore';
import styles from './HarmonyScalePanel.module.css';

interface ToggleProps<T extends string> {
  label: string;
  value: T;
  options: ReadonlyArray<{ value: T; label: string }>;
  onChange: (value: T) => void;
}

function Toggle<T extends string>({ label, value, options, onChange }: ToggleProps<T>) {
  return (
    <div className={styles.toggle} role="group" aria-label={label}>
      {options.map((option) => (
        <button
          key={option.value}
          className={`${styles.toggleButton} ${option.value === value ? styles.toggleActive : ''}`}
          aria-pressed={option.value === value}
          onClick={() => onChange(option.value)}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

export function HarmonyScalePanel() {
  const keyContext = useSharedStore((state) => state.keyContext);
  const overlay = useHarmonyStore((state) => state.scaleOverlay);
  const setScaleOverlay = useHarmonyStore((state) => state.setScaleOverlay);

  if (!keyContext) {
    return <p className={styles.empty}>Choose a key first, then its scales will show up here.</p>;
  }

  const activeScale = resolveOverlayScale(keyContext.type, overlay.scaleType).type;

  return (
    <div className={styles.panel}>
      <div className={styles.power}>
        <Toggle
          label="Scale behind the chord"
          value={overlay.isOn ? 'on' : 'off'}
          options={[
            { value: 'off', label: 'Scale Off' },
            { value: 'on', label: 'Scale On' },
          ]}
          onChange={(value) => setScaleOverlay({ isOn: value === 'on' })}
        />
      </div>

      <div className={styles.scales}>
        {OVERLAY_SCALES[keyContext.type].map(({ type, label }) => {
          const isActive = overlay.isOn && type === activeScale;
          return (
            <button
              key={type}
              className={`${styles.scale} ${isActive ? styles.scaleActive : ''}`}
              aria-pressed={isActive}
              onClick={() => setScaleOverlay({ scaleType: type, isOn: true })}
            >
              <span className={isActive ? styles.scaleNameActive : undefined}>
                {keyContext.root} {label}
              </span>
              <span className={styles.scaleNotes}>
                {getScale(keyContext.root, type)?.notes.join(' ')}
              </span>
            </button>
          );
        })}
      </div>

      <div className={styles.options}>
        <div>
          <h3 className={styles.optionTitle}>Show</h3>
          <Toggle
            label="How much of the neck to show"
            value={overlay.range}
            options={[
              { value: 'chord', label: 'Near chord' },
              { value: 'neck', label: 'Whole neck' },
            ]}
            onChange={(range) => setScaleOverlay({ range, isOn: true })}
          />
        </div>
        <div>
          <h3 className={styles.optionTitle}>Chord tones</h3>
          <Toggle
            label="How to show chord tones"
            value={overlay.showRings ? 'rings' : 'dots'}
            options={[
              { value: 'rings', label: 'Rings' },
              { value: 'dots', label: 'Dots' },
            ]}
            onChange={(value) => setScaleOverlay({ showRings: value === 'rings', isOn: true })}
          />
        </div>
      </div>
    </div>
  );
}
