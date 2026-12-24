/** A labeled setting with two or more choices shown side by side */

import styles from './SegmentedSetting.module.css';

interface SegmentedSettingProps<T extends string> {
  label: string;
  hint?: string;
  value: T;
  options: ReadonlyArray<{ value: T; label: string }>;
  onChange: (value: T) => void;
}

export function SegmentedSetting<T extends string>({ label, hint, value, options, onChange }: SegmentedSettingProps<T>) {
  return (
    <fieldset className={styles.setting}>
      <legend className={styles.label}>{label}</legend>
      <div className={styles.options}>
        {options.map((option) => (
          <button
            key={option.value}
            className={`${styles.option} ${option.value === value ? styles.optionActive : ''}`}
            aria-pressed={option.value === value}
            onClick={() => onChange(option.value)}
          >
            {option.label}
          </button>
        ))}
      </div>
      {hint && <p className={styles.hint}>{hint}</p>}
    </fieldset>
  );
}
