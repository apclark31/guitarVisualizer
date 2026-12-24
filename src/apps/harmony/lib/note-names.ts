import { Note, Scale } from '@tonaljs/tonal';
import type { KeyContext } from '../../../shared/types';

/** Note name as the key spells it: Bb in F major, A# in B major. Outside the key, follows its flats or sharps */
export function getNoteName(midi: number, key: KeyContext): string {
  const { notes } = Scale.get(`${key.root} ${key.type}`);
  const inKey = notes.find((note) => Note.chroma(note) === ((midi % 12) + 12) % 12);
  if (inKey) return inKey;
  const usesFlats = notes.some((note) => note.includes('b'));
  return Note.pitchClass(usesFlats ? Note.fromMidi(midi) : Note.fromMidiSharps(midi));
}
