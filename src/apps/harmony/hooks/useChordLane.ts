/**
 * useChordLane - What the neck, position nav and editor do for the chords
 */

import { createElement, Fragment, useMemo } from 'react';
import { Note } from '@tonaljs/tonal';
import { useSharedStore } from '../../../shared/store';
import type { GuitarStringState, StringIndex } from '../../../shared/types';
import type { LaneEditorProps } from '../components/song/LaneEditor';
import { changeChord, closeGap, getTieChord, repeatChord, restChord, setChordLength, toggleChordTie } from '../lib/chord-edit';
import type { ChordContent, ChordEdit } from '../lib/chord-edit';
import { applyDrag } from '../lib/block-drag';
import type { BlockDrag } from '../lib/block-drag';
import { getChordName } from '../lib/chord-labels';
import { getHeardNotes } from '../lib/chord-suggest';
import { getNoteName } from '../lib/note-names';
import { getPlaceLabel } from '../lib/place-label';
import { getKeyChords } from '../lib/song-link';
import { getDefaultChordLength, getNoteAt } from '../lib/song-timeline';
import { getChordFrets, getChordVoicings, useSongStore } from '../store/useSongStore';
import type { ChordBlock } from '../types/song';

/** Semitones above the root, for the chords a key is made of */
const TRIADS: Record<string, readonly number[]> = { Major: [0, 4, 7], Minor: [0, 3, 7], Diminished: [0, 3, 6] };

interface UseChordLaneOptions {
  playNotes: (notes: string[]) => Promise<void>;
  stop: () => void;
  /** Opens the Library's chord list */
  onMore: () => void;
}

export function useChordLane({ playNotes, stop, onMore }: UseChordLaneOptions) {
  const tuning = useSharedStore((state) => state.tuning);
  const song = useSongStore((state) => state.song);
  const selectedChordId = useSongStore((state) => state.selectedChordId);
  const chordSlot = useSongStore((state) => state.chordSlot);
  const { select, setFocus, editChords, fillChordSlot, placeChord, openChordSlot, setChordSlotLength, setVoicingIndex, openSlot, closeChordGap } = useSongStore.getState();

  const chord = song?.chords.find((c) => c.id === selectedChordId) ?? null;
  const frets = useMemo(() => getChordFrets(chord, tuning), [chord, tuning]);
  const root = chord?.root;
  const quality = chord?.quality;
  const voicingCount = useMemo(
    () => (root && quality ? getChordVoicings({ root, quality }, tuning).length : 0),
    [root, quality, tuning]
  );

  const hear = (content: ChordContent | null) => {
    if (!content) return;
    const shape: GuitarStringState = getChordFrets({ id: '', start: 0, length: 1, ...content }, tuning);
    playNotes(tuning.flatMap((open, i) => {
      const fret = shape[i as StringIndex];
      const midi = Note.midi(open);
      return fret === null || midi === null ? [] : [Note.fromMidi(midi + fret)];
    }));
  };

  /** Apply an edit, then play the chord it leaves selected */
  const edit = (change: (chords: readonly ChordBlock[], id: string, isPinned: boolean) => ChordEdit) => {
    stop();
    editChords(change);
    const state = useSongStore.getState();
    hear(state.song?.chords.find((c) => c.id === state.selectedChordId) ?? null);
  };

  /**
   * Put a chord in the slot, or give it to the selected one. With `staysSelected` the slot doesn't
   * move on, so the next choice replaces this one
   */
  const choose = (content: ChordContent, staysSelected = false) => {
    stop();
    if (chord) {
      const isSame = chord.root === content.root && chord.quality === content.quality && chord.voicingIndex === content.voicingIndex;
      if (isSame) hear(chord);
      else edit((chords, id) => changeChord(chords, id, content));
      return;
    }
    if (!useSongStore.getState().chordSlot) openChordSlot();
    if (staysSelected) placeChord(content);
    else fillChordSlot(content);
    hear(content);
  };

  const selectChord = (chordId: string) => {
    stop();
    const target = song?.chords.find((c) => c.id === chordId);
    if (!song || !target) return;
    const noteId = getNoteAt(song.melody, target.start)?.id ?? null;
    select(noteId, chordId);
    if (!noteId) openSlot(song.melody.length);
    setFocus('chords');
    hear(target);
  };

  const selectSlot = (start: number) => {
    stop();
    openChordSlot(start);
    setFocus('chords');
  };

  /** Keep what a drag showed. The chord doesn't have to be selected yet */
  const drop = (drag: BlockDrag) => {
    if (!song) return;
    const result = applyDrag(song, drag);
    if (!result) return;
    stop();
    const start = result.chords.find((c) => c.id === drag.id)?.start ?? 0;
    const noteId = getNoteAt(song.melody, start)?.id ?? null;
    select(noteId, drag.id);
    if (!noteId) openSlot(song.melody.length);
    setFocus('chords');
    edit(() => ({ chords: result.chords, selectedId: drag.id }));
  };

  const withoutPlayback = (action: () => void) => {
    stop();
    action();
  };

  const stepVoicing = (by: 1 | -1) => {
    if (!chord || voicingCount < 2) return;
    stop();
    const voicingIndex = (chord.voicingIndex + by + voicingCount) % voicingCount;
    setVoicingIndex(chord.id, voicingIndex);
    hear({ ...chord, voicingIndex });
  };

  const getEditor = (): LaneEditorProps | null => {
    if (!song) return null;
    const { key, timeSignature, melody } = song;
    const melodyHasNotes = melody.some((note) => note.midi !== null);
    const length = chord?.length ?? chordSlot?.length ?? getDefaultChordLength(timeSignature);
    const start = chord?.start ?? chordSlot?.start ?? 0;
    /** The first melody note heard while this chord lasts */
    const melodyNote = getHeardNotes(melody, start, length)[0]?.midi ?? null;
    const melodyChroma = melodyNote === null ? null : melodyNote % 12;
    const tie = chord && getTieChord(song.chords, chord.id);
    const hasChord = chord !== null;
    // Under a melody, taking out space would pull later chords away from their notes
    const hasGap = !melodyHasNotes && chordSlot !== null &&
      closeGap(song.chords, chordSlot.start, chordSlot.length).some((c, i) => c.start !== song.chords[i].start);

    return {
      padsLabel: 'Chord',
      title: `${chord ? getChordName(chord.root, chord.quality) : 'Next chord'} · ${getPlaceLabel(start, timeSignature)}`,
      hint: melodyNote !== null
        ? `Marked chords contain the melody note ${getNoteName(melodyNote, key)}`
        : `Pick a chord to ${chord ? 'change' : 'add'} it`,
      length,
      onLength: (value) => (chord ? edit((chords, id, isPinned) => setChordLength(chords, id, value, isPinned)) : setChordSlotLength(value)),
      pads: getKeyChords(key).map(({ root: padRoot, quality: padQuality, numeral }) => {
        const chromas = (TRIADS[padQuality] ?? []).map((semitones) => ((Note.chroma(padRoot) ?? 0) + semitones) % 12);
        const name = getChordName(padRoot, padQuality);
        const hasMelodyNote = melodyChroma !== null && chromas.includes(melodyChroma);
        return {
          id: numeral,
          label: createElement(Fragment, null, numeral, ' ', createElement('span', null, name)),
          detail: chromas.map((chroma, i) => createElement(Fragment, { key: chroma },
            i > 0 && ' ',
            chroma === melodyChroma ? createElement('mark', null, getNoteName(chroma, key)) : getNoteName(chroma, key)
          )),
          name: `${name}${hasMelodyNote ? ', contains the melody note' : ''}`,
          isOn: chord !== null && chord.root === padRoot && chord.quality === padQuality,
          onClick: () => choose({ root: padRoot, quality: padQuality, voicingIndex: 0 }),
        };
      }),
      extraPad: melodyNote === null
        ? { id: 'more', label: '+ More', detail: 'chords', name: 'More chords', isExtra: true, onClick: onMore }
        : {
            id: 'more', label: `With ${getNoteName(melodyNote, key)}`, detail: 'chords',
            name: `Chords with ${getNoteName(melodyNote, key)}`, isExtra: true, onClick: onMore,
          },
      actions: [
        { label: 'Voicing', name: 'Previous voicing', icon: 'previous', isEnabled: voicingCount > 1, onClick: () => stepVoicing(-1) },
        { label: 'Voicing', name: 'Next voicing', icon: 'next', isEnabled: voicingCount > 1, onClick: () => stepVoicing(1) },
        { label: 'Rest', icon: 'rest', isEnabled: hasChord || chordSlot !== null, onClick: () => (chord ? edit((chords, id) => restChord(chords, id)) : fillChordSlot(null)) },
        { label: 'Repeat', icon: 'repeat', isEnabled: hasChord, onClick: () => edit((chords, id, isPinned) => repeatChord(chords, id, isPinned)) },
        { label: 'Tie', icon: 'tie', isEnabled: hasChord, isOn: Boolean(tie?.isTied), onClick: () => edit(toggleChordTie) },
        { label: 'Insert', name: 'Insert after', icon: 'insert', isEnabled: hasChord, onClick: () => selectSlot(start + length) },
      ],
      canDelete: hasChord || hasGap,
      onDelete: () => {
        if (chord) edit((chords, id) => restChord(chords, id));
        else withoutPlayback(closeChordGap);
      },
    };
  };

  return { chord, frets, voicingCount, stepVoicing, selectChord, selectSlot, drop, choose, getEditor };
}
