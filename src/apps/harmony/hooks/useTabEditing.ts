/**
 * useTabEditing - Writing and editing the melody in tablature
 *
 * On a phone the melody drawer is the editor, and every tap is a step to undo. On a computer
 * Enter starts an edit and keeps it, Escape puts the note back, and one edit is one step.
 */

import { createElement, useEffect, useState } from 'react';
import { Note } from '@tonaljs/tonal';
import { FRET_COUNT } from '../../../shared/config/constants';
import { useSharedStore } from '../../../shared/store';
import type { StringIndex } from '../../../shared/types';
import { FretRow } from '../components/song/FretRow';
import type { LaneEditorProps } from '../components/song/LaneEditor';
import type { TabEditing } from '../components/song/TabRow';
import { getKeyChromas } from '../lib/melody-edit';
import { getClosestFret, getMidiAt, getOnString, stepFret, stepString } from '../lib/tab-edit';
import { useSongStore } from '../store/useSongStore';
import type { NeckPosition } from '../types/song';
import type { useMelodyLane } from './useMelodyLane';

/** Where a first note goes, without any other to stay close to */
const FIRST_STRING = 4;
const FIRST_FRET = 5;

function getStringName(tuning: readonly string[], string: number): string {
  const names = tuning.map((open) => Note.pitchClass(open));
  const isTwice = names.filter((name) => name === names[string]).length > 1;
  return isTwice ? `${string < tuning.length / 2 ? 'low' : 'high'} ${names[string]}` : names[string];
}

interface UseTabEditingOptions {
  isTab: boolean;
  isMobile: boolean;
  melodyLane: ReturnType<typeof useMelodyLane>;
}

export function useTabEditing({ isTab, isMobile, melodyLane }: UseTabEditingOptions) {
  const tuning = useSharedStore((state) => state.tuning);
  const steps = useSharedStore((state) => state.tabSteps);
  const song = useSongStore((state) => state.song);
  const focus = useSongStore((state) => state.focus);
  const lanes = useSongStore((state) => state.lanes);
  const slot = useSongStore((state) => state.slot);
  const selectedNoteId = useSongStore((state) => state.selectedNoteId);
  const isPlaying = useSongStore((state) => state.isPlaying);
  const isEditorOpen = useSongStore((state) => state.isEditorOpen);
  const isInEdit = useSongStore((state) => state.editStart !== null);
  const { beginEdit, saveEdit } = useSongStore.getState();
  const [chosenString, setChosenString] = useState<number | null>(null);

  // Leaving tab keeps what was changed
  useEffect(() => {
    if (!isTab) saveEdit();
  }, [isTab, saveEdit]);

  const canEdit = isTab && song !== null && focus === 'melody' && lanes.melody.isShown && !isPlaying;
  const isEditing = canEdit && (isMobile ? isEditorOpen : isInEdit || slot !== null);

  const { position, positions, put, selectNote, selectSlot } = melodyLane;
  const melody = song?.melody ?? [];
  const index = slot ? slot.index : melody.findIndex((note) => note.id === selectedNoteId);
  const chromas = song ? getKeyChromas(song.key) : [];

  /** The note before, which a new one stays close to */
  const before = melody.slice(0, Math.max(0, index)).filter((note) => positions.has(note.id)).at(-1);
  const hand = (before && positions.get(before.id)) ?? null;
  const cursorString = position?.stringIndex ?? chosenString ?? hand?.stringIndex ?? FIRST_STRING;

  const place = (to: NeckPosition | null) => {
    if (!to) return;
    setChosenString(to.stringIndex);
    put(getMidiAt(to, tuning), to);
  };
  const getPlace = (string: number): NeckPosition | null => (position
    ? getOnString(getMidiAt(position, tuning), string, tuning, FRET_COUNT)
    : getClosestFret(string, hand?.fret ?? FIRST_FRET, tuning, FRET_COUNT, chromas));

  const moveString = (direction: 1 | -1) => {
    if (position) place(stepString(position, direction, tuning, FRET_COUNT));
    else setChosenString(Math.max(0, Math.min(tuning.length - 1, cursorString + direction)));
  };
  const moveFret = (direction: 1 | -1) => {
    if (position) place(stepFret(position, direction, tuning, FRET_COUNT, steps === 'key' ? chromas : null));
  };
  const setFret = (fret: number) => {
    if (fret >= 0 && fret <= FRET_COUNT) place({ stringIndex: cursorString as StringIndex, fret });
  };

  /** Along the melody, and on to the empty place at the end */
  const moveAlong = (direction: 1 | -1) => {
    const next = slot && direction > 0 ? index : index + direction;
    if (next < 0) return;
    const wasInEdit = useSongStore.getState().editStart !== null;
    saveEdit();
    const note = melody[next];
    if (!note) {
      selectSlot(melody.length);
      return;
    }
    selectNote(note.id);
    if (wasInEdit) beginEdit();
  };

  /** A tap on a note. On the selected one it starts editing, and while editing it moves on to that note */
  const chooseNote = (noteId: string) => {
    if (isMobile || !isTab) {
      selectNote(noteId);
      return;
    }
    const isAgain = noteId === selectedNoteId && focus === 'melody';
    const wasInEdit = useSongStore.getState().editStart !== null;
    saveEdit();
    selectNote(noteId);
    if (isAgain || wasInEdit) beginEdit();
  };

  const editing: TabEditing | null = isEditing ? {
    cursorString,
    getPlace,
    onString: (string) => place(getPlace(string)),
    onFretStep: moveFret,
    onDragStart: () => {
      if (isMobile) beginEdit();
    },
    onDragEnd: () => {
      if (isMobile) saveEdit();
    },
  } : null;

  /** The editor below, with frets instead of notes */
  const getEditor = (editor: LaneEditorProps | null): LaneEditorProps | null => {
    if (!editor || !isTab || !song || focus !== 'melody') return editor;
    const stringName = getStringName(tuning, cursorString);
    const [name, where] = editor.title.split(' · ');
    return {
      ...editor,
      padsLabel: 'Fret',
      title: `${name}${position ? `, ${stringName} string, fret ${position.fret}` : ''} · ${where}`,
      hint: slot
        ? `Pick a string${isMobile ? '' : ' with ↑ ↓'}, then a fret`
        : isInEdit ? '↑ ↓ string · ← → fret · or type a fret · Enter keeps it · Esc puts it back' : 'Enter to edit · ← → to move along · Space to play',
      padsContent: createElement(FretRow, {
        musicKey: song.key,
        chromas,
        openMidi: Note.midi(tuning[cursorString]) ?? 0,
        stringName,
        fret: position?.fret ?? null,
        nearFret: position?.fret ?? getPlace(cursorString)?.fret ?? 0,
        onFret: setFret,
        onStep: isMobile ? { note: moveAlong, string: moveString } : undefined,
      }),
    };
  };

  return { editing, chooseNote, moveString, moveFret, setFret, moveAlong, getEditor, isInEdit, index };
}
