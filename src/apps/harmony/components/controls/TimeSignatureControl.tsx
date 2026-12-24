/**
 * TimeSignatureControl - How the timeline is divided into bars
 */

import type { TimeSignature } from '../../types/song';
import panel from '../library/HarmonyScalePanel.module.css';
import tempo from './TempoControl.module.css';

const OPTIONS: readonly TimeSignature[] = ['4/4', '3/4', '2/4', '6/8', '12/8'];

interface TimeSignatureControlProps {
  value: TimeSignature;
  onChange: (value: TimeSignature) => void;
}

export function TimeSignatureControl({ value, onChange }: TimeSignatureControlProps) {
  return (
    <div className={tempo.control}>
      <span className={tempo.label}>Time signature</span>
      <div className={panel.toggle} role="group" aria-label="Time signature">
        {OPTIONS.map((option) => (
          <button
            key={option}
            className={`${panel.toggleButton} ${option === value ? panel.toggleActive : ''}`}
            aria-pressed={option === value}
            onClick={() => onChange(option)}
          >
            {option}
          </button>
        ))}
      </div>
    </div>
  );
}
