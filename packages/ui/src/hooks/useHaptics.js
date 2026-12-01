import { useCallback } from 'react';

export function isReducedMotionPreferred() {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function triggerHaptic(pattern = 15) {
  if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return false;
  if (isReducedMotionPreferred()) return false;
  try {
    return Boolean(navigator.vibrate(pattern));
  } catch {
    return false;
  }
}

export function useHaptics() {
  const isSupported = typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';
  const tick = useCallback(() => triggerHaptic(6), []);
  const tap = useCallback(() => triggerHaptic(12), []);
  const success = useCallback(() => triggerHaptic([15, 30, 15]), []);
  const pattern = useCallback(pat => triggerHaptic(pat), []);
  return { isSupported, tick, tap, success, pattern };
}

export default useHaptics;
