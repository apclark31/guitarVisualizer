/**
 * MelodyEditor - Everything that changes the selected melody note
 *
 * Always the same size, whatever is selected, so nothing around it moves.
 */

import type { ReactNode } from 'react';
import { getBaseLength, isDotted, NOTE_LENGTHS, toggleDot } from '../../lib/melody-edit';
import styles from './MelodyEditor.module.css';

export interface MelodyEditorProps {
  /** What the buttons act on: the empty slot, a note, a rest, or nothing yet */
  selection: 'slot' | 'note' | 'rest' | null;
  /** What is selected and where, e.g. "A · Bar 1, beat 2" */
  title: string;
  hint: string;
  length: number | null;
  isTied: boolean;
  isPlaying: boolean;
  canPlay: boolean;
  canUndo: boolean;
  /** A note tapped on the neck is ready to add, or differs from the selected one */
  canCommit: boolean;
  hasPrevious: boolean;
  hasNext: boolean;
  /** Only where the editor can be closed */
  onDone?: () => void;
  onMove: (step: 1 | -1) => void;
  onPlayStop: () => void;
  onUndo: () => void;
  /** Add to the slot, or update the selected note */
  onCommit: () => void;
  onDelete: () => void;
  onLength: (length: number) => void;
  onStep: (direction: 1 | -1) => void;
  onRest: () => void;
  onRepeat: () => void;
  onTie: () => void;
  onInsert: () => void;
}

const LENGTH_LABELS: Record<(typeof NOTE_LENGTHS)[number], string> = {
  1: '16th', 2: '8th', 4: 'Quarter', 8: 'Half', 16: 'Whole',
};

function NoteIcon({ length }: { length: number }) {
  const isFilled = length <= 4;
  const flags = length === 1 ? 2 : length === 2 ? 1 : 0;
  return (
    <svg viewBox="0 0 22 28" aria-hidden="true">
      <ellipse
        cx="8" cy="22" rx="5.2" ry="3.8" transform="rotate(-20 8 22)"
        fill={isFilled ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.8"
      />
      {length < 16 && <path d="M12.8 21V3" stroke="currentColor" strokeWidth="1.8" />}
      {flags > 0 && <path d="M12.8 3c1 4 6 5 5 11" fill="none" stroke="currentColor" strokeWidth="2" />}
      {flags > 1 && <path d="M12.8 8c1 4 6 5 5 10" fill="none" stroke="currentColor" strokeWidth="2" />}
    </svg>
  );
}

function ActionIcon({ path }: { path: string }) {
  return (
    <svg viewBox="0 0 22 28" aria-hidden="true">
      <path d={path} fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

const ICONS = {
  down: 'M11 5v17M5 16l6 6 6-6',
  up: 'M11 23V6M5 12l6-6 6 6',
  rest: 'M8 4l6 7-4 4 5 6c-4-2-7 0-4 4',
  repeat: 'M3 9h10v13H3zM8 9V5h11v13h-6',
  tie: 'M2 12c3 9 15 9 18 0',
  insert: 'M3 6v16M19 6v16M11 9v10M6 14h10',
};

export function MelodyEditor({
  selection, title, hint, length, isTied, isPlaying, canPlay, canUndo, canCommit, hasPrevious, hasNext,
  onDone, onMove, onPlayStop, onUndo, onCommit, onDelete, onLength, onStep, onRest, onRepeat, onTie, onInsert,
}: MelodyEditorProps) {
  const hasNote = selection === 'note' || selection === 'rest';
  const hasPitch = selection === 'note';

  const actions: { label: string; name?: string; icon: ReactNode; isEnabled: boolean; isOn?: boolean; onClick: () => void }[] = [
    { label: 'Down', name: 'Step down', icon: <ActionIcon path={ICONS.down} />, isEnabled: hasPitch, onClick: () => onStep(-1) },
    { label: 'Up', name: 'Step up', icon: <ActionIcon path={ICONS.up} />, isEnabled: hasPitch, onClick: () => onStep(1) },
    { label: 'Rest', icon: <ActionIcon path={ICONS.rest} />, isEnabled: hasPitch || selection === 'slot', onClick: onRest },
    { label: 'Repeat', icon: <ActionIcon path={ICONS.repeat} />, isEnabled: hasNote, onClick: onRepeat },
    { label: 'Tie', icon: <ActionIcon path={ICONS.tie} />, isEnabled: hasPitch, isOn: isTied, onClick: onTie },
    { label: 'Insert', name: 'Insert after', icon: <ActionIcon path={ICONS.insert} />, isEnabled: hasNote, onClick: onInsert },
  ];

  return (
    <div className={styles.editor}>
      <div className={styles.strip}>
        <button className={styles.move} onClick={() => onMove(-1)} disabled={!hasPrevious} aria-label="Previous">
          &lsaquo;
        </button>
        <div className={styles.status} aria-live="polite">
          <strong>{title}</strong>
          <span>{hint}</span>
        </div>
        <button className={styles.move} onClick={() => onMove(1)} disabled={!hasNext} aria-label="Next">
          &rsaquo;
        </button>
        {onDone && <button className={styles.done} onClick={onDone}>Done</button>}
      </div>

      <div className={styles.mainRow}>
        <button className={styles.main} onClick={onPlayStop} disabled={!canPlay}>{isPlaying ? 'Stop' : 'Play'}</button>
        <button className={styles.main} onClick={onUndo} disabled={!canUndo}>Undo</button>
        <button className={`${styles.main} ${styles.commit}`} onClick={onCommit} disabled={!canCommit}>
          {hasNote ? 'Update' : 'Add'}
        </button>
        <button className={styles.main} onClick={onDelete} disabled={!hasNote}>Delete</button>
      </div>

      <div className={styles.grid} role="group" aria-label="Note length">
        {NOTE_LENGTHS.map((value) => {
          const isOn = length !== null && getBaseLength(length) === value;
          return (
            <button
              key={value}
              className={`${styles.option} ${isOn ? styles.on : ''}`}
              aria-pressed={isOn}
              disabled={length === null}
              onClick={() => onLength(value)}
            >
              <NoteIcon length={value} />
              {LENGTH_LABELS[value]}
            </button>
          );
        })}
        <button
          className={`${styles.option} ${length !== null && isDotted(length) ? styles.on : ''}`}
          aria-pressed={length !== null && isDotted(length)}
          disabled={length === null || toggleDot(length) === length}
          onClick={() => length !== null && onLength(toggleDot(length))}
        >
          <svg viewBox="0 0 22 28" aria-hidden="true"><circle cx="11" cy="20" r="3" fill="currentColor" /></svg>
          Dotted
        </button>
      </div>

      <div className={styles.grid} role="group" aria-label="Note actions">
        {actions.map(({ label, name, icon, isEnabled, isOn, onClick }) => (
          <button
            key={label}
            className={`${styles.option} ${styles.action} ${isOn ? styles.on : ''}`}
            aria-label={name}
            aria-pressed={isOn}
            disabled={!isEnabled}
            onClick={onClick}
          >
            {icon}
            {label}
          </button>
        ))}
      </div>
    </div>
  );
}
