/**
 * useSamplerEngine - Shared Tone.js sampler lifecycle
 *
 * Manages the audio chain (Sampler -> Reverb -> Limiter -> Destination),
 * volume syncing, iOS audio unlock, and basic note playback.
 *
 * Used as a base by both Chord Compass (useAudioEngine) and
 * Scale Sage (useScaleAudioEngine).
 */

import { useEffect, useRef, useCallback } from 'react';
import type { Sampler } from 'tone';
import { useSharedStore } from '../store';
import { GUITAR_SAMPLER_CONFIG } from '../config/instruments';
import { unlockIOSAudio } from '../lib/ios-audio-unlock';
import { getLoadedTone, loadTone } from '../lib/tone-loader';

export function useSamplerEngine() {
  const samplerRef = useRef<Sampler | null>(null);

  const { isAudioLoaded, setAudioLoaded, volume } = useSharedStore();

  // Initialize audio chain once Tone.js has loaded
  useEffect(() => {
    let cancelled = false;
    let disposeChain: (() => void) | null = null;

    loadTone().then((Tone) => {
      if (cancelled) return;

      // Create effects chain: Sampler -> Reverb -> Limiter -> Destination
      const limiter = new Tone.Limiter(-1).toDestination();
      const reverb = new Tone.Reverb({
        decay: 1.5,
        wet: 0.2,
      }).connect(limiter);

      const sampler = new Tone.Sampler({
        ...GUITAR_SAMPLER_CONFIG,
        onload: () => {
          console.log('Guitar samples loaded');
          setAudioLoaded(true);
        },
        onerror: (error) => {
          console.error('Failed to load samples:', error);
        },
      }).connect(reverb);
      sampler.volume.value = useSharedStore.getState().volume;

      samplerRef.current = sampler;
      disposeChain = () => {
        samplerRef.current = null;
        sampler.dispose();
        reverb.dispose();
        limiter.dispose();
      };
    }).catch((error) => {
      console.error('Failed to load audio engine:', error);
    });

    // Cleanup on unmount
    return () => {
      cancelled = true;
      disposeChain?.();
    };
  }, [setAudioLoaded]);

  // Update volume when it changes
  useEffect(() => {
    if (samplerRef.current) {
      samplerRef.current.volume.value = volume;
    }
  }, [volume]);

  // Start audio context (must be called from user interaction)
  const startAudio = useCallback(async () => {
    // Unlock iOS audio SYNCHRONOUSLY first (must stay in gesture call stack)
    unlockIOSAudio();

    try {
      // Avoid awaiting when Tone is loaded: resuming must stay in the gesture too
      const Tone = getLoadedTone() ?? await loadTone();
      if (Tone.getContext().state !== 'running') {
        await Tone.start();
        console.log('Audio context started');
      }
    } catch (error) {
      console.error('Failed to start audio:', error);
    }
  }, []);

  // iOS PWA fix: pre-warm the audio context on the first touch anywhere. Keeps
  // listening until it is running, in case the first tap lands before Tone loads.
  useEffect(() => {
    const removeListeners = () => {
      document.removeEventListener('touchstart', warmUpAudio);
      document.removeEventListener('click', warmUpAudio);
    };
    const warmUpAudio = () => {
      if (getLoadedTone()?.getContext().state === 'running') {
        removeListeners();
        return;
      }
      startAudio();
    };

    document.addEventListener('touchstart', warmUpAudio, { passive: true });
    document.addEventListener('click', warmUpAudio);
    return removeListeners;
  }, [startAudio]);

  // Play a single note
  const playNote = useCallback(async (note: string, duration: number = 1) => {
    await startAudio();

    if (!samplerRef.current || !isAudioLoaded) return;

    const now = samplerRef.current.now();
    samplerRef.current.triggerAttackRelease(note, duration, now);
  }, [isAudioLoaded, startAudio]);

  // Stop all currently playing notes
  const stopAll = useCallback(() => {
    if (samplerRef.current) {
      samplerRef.current.releaseAll();
    }
  }, []);

  return {
    samplerRef,
    isLoaded: isAudioLoaded,
    playNote,
    stopAll,
    startAudio,
  };
}
