/**
 * HarmonyTitle - Key and name of what is open. Opens the sheet that switches between them.
 */

import type { KeyContext } from '../../../../shared/types';
import styles from './HarmonyTitle.module.css';

interface HarmonyTitleProps {
  keyContext: KeyContext | null;
  name: string | null;
  /** Shown in place of the key when there isn't one */
  emptyLabel?: string;
  onOpen: () => void;
}

export function HarmonyTitle({ keyContext, name, emptyLabel = 'No Key Selected', onOpen }: HarmonyTitleProps) {
  const keyLabel = keyContext
    ? `${keyContext.root} ${keyContext.type === 'major' ? 'Major' : 'Minor'}`
    : emptyLabel;

  return (
    <button className={styles.title} onClick={onOpen} aria-haspopup="dialog">
      <span className={`${styles.key} ${keyContext ? '' : styles.muted}`}>{keyLabel}</span>
      {name && (
        <>
          <span className={styles.dot}>&middot;</span>
          <span className={styles.name}>{name}</span>
        </>
      )}
      <span className={styles.arrow} aria-hidden="true" />
    </button>
  );
}
