/**
 * LaneEditor - Everything that changes the selected note or chord
 *
 * The same places for the same things in both lanes, and always the same size, so nothing moves.
 * On phones it shows one group of buttons at a time: what to put there, its length, or edits.
 */

import { useState } from 'react';
import type { ReactNode } from 'react';
import { getBaseLength, isDotted, NOTE_LENGTHS, toggleDot } from '../../lib/melody-edit';
import styles from './LaneEditor.module.css';

export interface EditorAction {
  label: string;
  /** Read out instead of the label, when the label is short */
  name?: string;
  icon: keyof typeof ICONS;
  isEnabled: boolean;
  isOn?: boolean;
  onClick: () => void;
}

export interface EditorPad {
  id: string;
  label: ReactNode;
  detail?: ReactNode;
  name?: string;
  isOn?: boolean;
  isEnabled?: boolean;
  /** Leads somewhere else, rather than putting something in the song */
  isExtra?: boolean;
  onClick: () => void;
}

export interface LaneEditorProps {
  /** What the first group is called on phones */
  padsLabel: string;
  /** What is selected and where, e.g. "G · Bar 1, beat 2" */
  title: string;
  hint: string;
  length: number;
  onLength: (length: number) => void;
  /** The seven of the key */
  pads: EditorPad[];
  /** Next to them */
  extraPad?: EditorPad;
  /** Takes the place of the pads, like the frets in tab */
  padsContent?: ReactNode;
  /** Two that step through choices, then four edits */
  actions: EditorAction[];
  /** Only shown in the phone's edit group */
  extraAction?: EditorAction;
  /** Puts the note tapped on the neck in the song */
  commit?: { label: string; isEnabled: boolean; onClick: () => void };
  canDelete: boolean;
  onDelete: () => void;
}

interface LaneEditorShellProps extends LaneEditorProps {
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  /** Phones only: closes the drawer */
  onClose?: () => void;
}

const LENGTH_LABELS: Record<(typeof NOTE_LENGTHS)[number], string> = {
  1: '16th', 2: '8th', 4: 'Quarter', 8: 'Half', 16: 'Whole',
};

const ICONS = {
  down: 'M11 5v17M5 16l6 6 6-6',
  up: 'M11 23V6M5 12l6-6 6 6',
  octave: 'M11 23V5M6 10l5-5 5 5M6 23h10',
  previous: 'M14 7l-7 7 7 7',
  next: 'M8 7l7 7-7 7',
  rest: 'M8 4l6 7-4 4 5 6c-4-2-7 0-4 4',
  repeat: 'M3 9h10v13H3zM8 9V5h11v13h-6',
  tie: 'M2 12c3 9 15 9 18 0',
  insert: 'M3 6v16M19 6v16M11 9v10M6 14h10',
  delete: 'M4 8h14M8 8V5h6v3M6 8l1 15h8l1-15',
  undo: 'M7 6l-5 5 5 5M2 11h11a6 6 0 0 1 0 12h-4',
  redo: 'M15 6l5 5-5 5M20 11H9a6 6 0 0 0 0 12h4',
  close: 'M4 11l7 7 7-7',
};

function Icon({ name }: { name: keyof typeof ICONS }) {
  return (
    <svg viewBox="0 0 22 28" aria-hidden="true">
      <path d={ICONS[name]} fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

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

type Group = 'pads' | 'length' | 'edit';

export function LaneEditor({
  padsLabel, title, hint, length, onLength, pads, extraPad, padsContent, actions, extraAction, commit, canDelete, onDelete,
  canUndo, canRedo, onUndo, onRedo, onClose,
}: LaneEditorShellProps) {
  const [group, setGroup] = useState<Group>('pads');
  const isPhone = onClose !== undefined;

  const renderAction = ({ label, name, icon, isEnabled, isOn, onClick }: EditorAction) => (
    <button
      key={name ?? label}
      className={`${styles.option} ${styles.action} ${isOn ? styles.on : ''}`}
      aria-label={name}
      aria-pressed={isOn}
      disabled={!isEnabled}
      onClick={onClick}
    >
      <Icon name={icon} />
      {label}
    </button>
  );

  const renderPad = ({ id, label, detail, name, isOn, isEnabled = true, isExtra, onClick }: EditorPad) => (
    <button
      key={id}
      className={`${styles.pad} ${isOn ? styles.on : ''} ${isExtra ? styles.extra : ''}`}
      aria-label={name}
      aria-pressed={isExtra ? undefined : Boolean(isOn)}
      disabled={!isEnabled}
      onClick={onClick}
    >
      <strong>{label}</strong>
      {detail && <small>{detail}</small>}
    </button>
  );

  const lengths = (
    <>
      {NOTE_LENGTHS.map((value) => {
        const isOn = getBaseLength(length) === value;
        return (
          <button key={value} className={`${styles.option} ${isOn ? styles.on : ''}`} aria-pressed={isOn} onClick={() => onLength(value)}>
            <NoteIcon length={value} />
            {LENGTH_LABELS[value]}
          </button>
        );
      })}
      <button
        className={`${styles.option} ${isDotted(length) ? styles.on : ''}`}
        aria-pressed={isDotted(length)}
        disabled={toggleDot(length) === length}
        onClick={() => onLength(toggleDot(length))}
      >
        <svg viewBox="0 0 22 28" aria-hidden="true"><circle cx="11" cy="20" r="3" fill="currentColor" /></svg>
        Dotted
      </button>
    </>
  );

  const commitButton = commit && (
    <button className={styles.commit} onClick={commit.onClick} disabled={!commit.isEnabled}>{commit.label}</button>
  );
  const history = (
    <>
      <button className={styles.tool} aria-label="Undo" onClick={onUndo} disabled={!canUndo}><Icon name="undo" /></button>
      <button className={styles.tool} aria-label="Redo" onClick={onRedo} disabled={!canRedo}><Icon name="redo" /></button>
    </>
  );

  if (isPhone) {
    const deleteAction: EditorAction = { label: 'Delete', icon: 'delete', isEnabled: canDelete, onClick: onDelete };
    const [stepBack, stepOn, ...edits] = actions;
    const groups: ReadonlyArray<{ id: Group; label: string }> = [
      { id: 'pads', label: padsLabel }, { id: 'length', label: 'Length' }, { id: 'edit', label: 'Edit' },
    ];
    return (
      <div className={styles.phone}>
        <p className={styles.spoken} aria-live="polite">{title}</p>
        <div className={styles.bar}>
          <div className={styles.groups} role="group" aria-label="Tools">
            {groups.map(({ id, label }) => (
              <button key={id} className={group === id ? styles.groupOn : ''} aria-pressed={group === id} onClick={() => setGroup(id)}>
                {label}
              </button>
            ))}
          </div>
          {history}
          <button className={styles.tool} aria-label="Close editor" onClick={onClose}><Icon name="close" /></button>
        </div>
        {group === 'pads' && (padsContent ?? (
          <div className={styles.four}>
            {pads.map(renderPad)}
            {commitButton || (extraPad && renderPad(extraPad))}
          </div>
        ))}
        {group === 'length' && <div className={`${styles.four} ${styles.three}`}>{lengths}</div>}
        {group === 'edit' && (
          <div className={styles.four}>
            {[stepBack, stepOn, ...(extraAction ? [extraAction] : []), ...edits, deleteAction].map(renderAction)}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className={styles.editor}>
      <div className={styles.strip}>
        <div className={styles.status} aria-live="polite">
          <strong>{title}</strong>
          <span>{hint}</span>
        </div>
        {!padsContent && commitButton}
        {history}
        <button className={styles.remove} onClick={onDelete} disabled={!canDelete}>Delete</button>
      </div>
      <div className={styles.grid} role="group" aria-label="Length">{lengths}</div>
      <div className={styles.grid} role="group" aria-label="Edit">{actions.map(renderAction)}</div>
      {padsContent ? <div className={styles.padsContent}>{padsContent}</div> : (
        <div className={styles.pads} role="group" aria-label={padsLabel}>
          {pads.map(renderPad)}
          {extraPad && renderPad(extraPad)}
        </div>
      )}
    </div>
  );
}
