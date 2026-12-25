/**
 * useMelodyLane - What the neck, position nav and editor do for the melody
 */

import { useCallback, useMemo, useRef } from 'react';
import { Note } from '@tonaljs/tonal';
import { FRET_COUNT } from '../../../shared/config/constants';
import { useSharedStore } from '../../../shared/store';
import type { StringIndex } from '../../../shared/types';
import type { LaneEditorProps } from '../components/song/LaneEditor';
import { DOUBLE_TAP_MS } from '../config/constants';
import { applyDrag } from '../lib/block-drag';
import type { BlockDrag } from '../lib/block-drag';
import {
  deleteNote, getKeyChromas, getTieIndex, makeRest, pinNotes, repeatNote, setLength, setPitch, stepPitch, toggleTie,
} from '../lib/melody-edit';
import type { MelodyEdit } from '../lib/melody-edit';
import { getMelodyPositions } from '../lib/melody-positions';
import { getNoteName } from '../lib/note-names';
import { getPlaceLabel } from '../lib/place-label';
import { getChordAt, getNoteSpots, getTimedMelody } from '../lib/song-timeline';
import { useSongStore } from '../store/useSongStore';
import type { MelodyNote, NeckPosition } from '../types/song';

const OCTAVE = 12;
/** Where a melody starts when there is no note to stay close to: E4, the open high string */
const FIRST_NOTE = 64;
const NO_NOTES: MelodyNote[] = [];

const isSamePlace = (a: NeckPosition | null, b: NeckPosition | null) =>
  a?.stringIndex === b?.stringIndex && a?.fret === b?.fret;

interface UseMelodyLaneOptions {
  playNote: (note: string) => Promise<void>;
  stop: () => void;
}

export function useMelodyLane({ playNote, stop }: UseMelodyLaneOptions) {
  const tuning = useSharedStore((state) => state.tuning);
  const isNeckHidden = useSharedStore((state) => state.isNeckHidden);
  const song = useSongStore((state) => state.song);
  const selectedNoteId = useSongStore((state) => state.selectedNoteId);
  const slot = useSongStore((state) => state.slot);
  const candidate = useSongStore((state) => state.candidate);
  const { select, setFocus, setCandidate, editMelody, fillSlot, openSlot, setSlotLength, openChordSlot } = useSongStore.getState();
  const lastTapRef = useRef<(NeckPosition & { time: number }) | null>(null);

  const melody = song?.melody ?? NO_NOTES;
  const selectedIndex = melody.findIndex((n) => n.id === selectedNoteId);
  const selectedNote = melody[selectedIndex] ?? null;
  const midi = selectedNote?.midi ?? null;
  const positions = useMemo(
    () => getMelodyPositions(melody, tuning, FRET_COUNT),
    [melody, tuning]
  );
  const position = (selectedNoteId && positions.get(selectedNoteId)) || null;
  const isPlayable = useCallback((pitch: number) => getNoteSpots(pitch, tuning, FRET_COUNT).length > 0, [tuning]);

  const hear = (pitch: number | null) => {
    if (pitch !== null) playNote(Note.fromMidi(pitch));
  };

  /** Apply an edit, then play the note it leaves selected */
  const edit = (change: (notes: readonly MelodyNote[], selected: number) => MelodyEdit) => {
    stop();
    // Everything stays where it is played, apart from what this changes
    editMelody((notes, selected) => change(pinNotes(notes, positions), selected));
    const state = useSongStore.getState();
    hear(state.song?.melody.find((n) => n.id === state.selectedNoteId)?.midi ?? null);
  };

  const getNearestSpot = (pitch: number) => {
    const from = position?.fret ?? 0;
    return getNoteSpots(pitch, tuning, FRET_COUNT).reduce((best, spot) =>
      Math.abs(spot.fret - from) < Math.abs(best.fret - from) ? spot : best
    );
  };

  /** Put a pitch in the slot, or give it to the selected note */
  const put = (pitch: number, place: NeckPosition) => {
    stop();
    if (slot) {
      fillSlot({ midi: pitch, position: place }, positions);
      hear(pitch);
    } else if (selectedNote) {
      edit((notes, selected) => setPitch(notes, selected, pitch, place));
    }
  };

  const isNewNote = candidate !== null && (slot !== null || candidate.midi !== midi || !isSamePlace(candidate, position));
  const commit = () => {
    if (candidate && isNewNote) put(candidate.midi, { stringIndex: candidate.stringIndex, fret: candidate.fret });
  };

  const selectNote = (noteId: string) => {
    stop();
    const timed = getTimedMelody(melody).find(({ note }) => note.id === noteId);
    if (!song || !timed) return;
    const chordId = getChordAt(song.chords, timed.start)?.id ?? null;
    select(noteId, chordId);
    if (!chordId) openChordSlot(timed.start);
    setFocus('melody');
    hear(timed.note.midi);
  };

  /** Keep what a drag showed. The note doesn't have to be selected yet */
  const drop = (drag: BlockDrag) => {
    if (!song) return;
    const result = applyDrag(song, drag);
    if (!result) return;
    stop();
    const { start } = getTimedMelody(result.melody).find(({ note }) => note.id === drag.id) ?? { start: 0 };
    const chordId = getChordAt(song.chords, start)?.id ?? null;
    select(drag.id, chordId);
    if (!chordId) openChordSlot(start);
    setFocus('melody');
    edit(() => ({ melody: result.melody, selected: result.melody.findIndex((n) => n.id === drag.id) }));
  };

  const selectSlot = (index: number) => {
    stop();
    openSlot(index);
    setFocus('melody');
  };

  /** One tap only listens. A quick second tap on the same fret adds or changes the note */
  const tapFret = (stringIndex: StringIndex, fret: number) => {
    const open = Note.midi(tuning[stringIndex]);
    if (!song || open === null || fret < 0) return;
    const pitch = open + fret;
    if (!getKeyChromas(song.key).includes(pitch % OCTAVE)) return;

    const lastTap = lastTapRef.current;
    const time = performance.now();
    if (lastTap && isSamePlace(lastTap, { stringIndex, fret }) && time - lastTap.time < DOUBLE_TAP_MS) {
      lastTapRef.current = null;
      commit();
      return;
    }
    lastTapRef.current = { stringIndex, fret, time };
    setCandidate({ stringIndex, fret, midi: pitch });
    hear(pitch);
  };

  const step = (direction: 1 | -1) => {
    if (midi === null || !song) return;
    const next = stepPitch(midi, direction, getKeyChromas(song.key), isPlayable);
    if (next !== null) put(next, getNearestSpot(next));
  };

  const spots = midi === null ? [] : getNoteSpots(midi, tuning, FRET_COUNT);
  const spotIndex = spots.findIndex((s) => isSamePlace(s, position));
  const movePosition = (by: 1 | -1) => {
    const place = spots[(spotIndex + by + spots.length) % spots.length];
    if (midi !== null && place) put(midi, place);
  };

  const getEditor = (): LaneEditorProps | null => {
    if (!song) return null;
    const { key, timeSignature } = song;
    const index = slot ? slot.index : selectedIndex;
    const time = melody.slice(0, Math.max(0, index)).reduce((sum, note) => sum + note.length, 0);
    const hasNote = selectedNote !== null;
    const hasPitch = midi !== null;
    const tieIndex = hasNote ? getTieIndex(melody, selectedIndex) : null;
    const isTied = tieIndex !== null && Boolean(melody[tieIndex].isTied);
    const verb = slot ? 'add' : 'change';

    /** The closest one to the last note, so a melody doesn't jump around */
    const lastPitch = midi ?? melody.slice(0, Math.max(0, index)).filter((n) => n.midi !== null).at(-1)?.midi ?? FIRST_NOTE;
    const getPitch = (chroma: number) => {
      const nearest = chroma + OCTAVE * Math.round((lastPitch - chroma) / OCTAVE);
      return [nearest, nearest + OCTAVE, nearest - OCTAVE].find(isPlayable) ?? null;
    };
    const octave = midi === null ? null : [midi + OCTAVE, midi - OCTAVE, midi - 2 * OCTAVE].find(isPlayable) ?? null;
    const changeOctave = () => {
      if (octave !== null) put(octave, getNearestSpot(octave));
    };
    const canEdit = slot !== null || hasNote;

    return {
      padsLabel: 'Note',
      title: `${slot ? 'Next note' : midi === null ? 'Rest' : getNoteName(midi, key)} · ${getPlaceLabel(time, timeSignature)}`,
      hint: candidate && isNewNote
        ? `${getNoteName(candidate.midi, key)}: tap again quickly, or press ${slot ? 'Add' : 'Change'}`
        : isTied ? 'Tied notes change together' : isNeckHidden ? `Pick a note to ${verb}` : `Tap the neck twice to ${verb}`,
      length: slot?.length ?? selectedNote?.length ?? 1,
      onLength: (length) => (slot ? setSlotLength(length) : edit((notes, i) => setLength(notes, i, length))),
      pads: getKeyChromas(key).map((chroma) => {
        const pitch = getPitch(chroma);
        return {
          id: String(chroma),
          label: getNoteName(chroma, key),
          isOn: midi !== null && midi % OCTAVE === chroma,
          isEnabled: canEdit && pitch !== null,
          onClick: () => pitch !== null && put(pitch, getNearestSpot(pitch)),
        };
      }),
      extraPad: {
        id: 'octave', label: '8va', detail: 'Octave', name: 'Move to another octave', isExtra: true,
        isEnabled: octave !== null, onClick: changeOctave,
      },
      extraAction: { label: 'Octave', icon: 'octave', isEnabled: octave !== null, onClick: changeOctave },
      actions: [
        { label: 'Down', name: 'Step down', icon: 'down', isEnabled: hasPitch, onClick: () => step(-1) },
        { label: 'Up', name: 'Step up', icon: 'up', isEnabled: hasPitch, onClick: () => step(1) },
        { label: 'Rest', icon: 'rest', isEnabled: slot !== null || hasPitch, onClick: () => (slot ? fillSlot({ midi: null }) : edit(makeRest)) },
        { label: 'Repeat', icon: 'repeat', isEnabled: hasNote, onClick: () => edit((notes, i) => repeatNote(notes, i)) },
        { label: 'Tie', icon: 'tie', isEnabled: hasPitch, isOn: isTied, onClick: () => edit(toggleTie) },
        { label: 'Insert', name: 'Insert after', icon: 'insert', isEnabled: hasNote, onClick: () => selectSlot(selectedIndex + 1) },
      ],
      commit: { label: slot ? 'Add' : 'Change', isEnabled: isNewNote, onClick: commit },
      canDelete: hasNote,
      onDelete: () => edit(deleteNote),
    };
  };

  return { put, midi, position, positions, spots, spotIndex, movePosition, selectNote, selectSlot, drop, tapFret, getEditor };
}
