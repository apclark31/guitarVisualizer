/**
 * Loads Tone.js in its own chunk so it doesn't delay first paint.
 *
 * useSamplerEngine calls loadTone() on mount rather than on the first tap:
 * iOS only lets audio start inside a user gesture, so Tone should already be
 * loaded by the time someone taps.
 */

type ToneModule = typeof import('tone');

let tone: ToneModule | null = null;
let pending: Promise<ToneModule> | null = null;

export function loadTone(): Promise<ToneModule> {
  pending ??= import('tone').then(
    (module) => {
      tone = module;
      return module;
    },
    (error) => {
      pending = null; // allow a retry on the next tap
      throw error;
    }
  );
  return pending;
}

/** Tone if it has already loaded. Lets callers stay synchronous inside a gesture. */
export function getLoadedTone(): ToneModule | null {
  return tone;
}
