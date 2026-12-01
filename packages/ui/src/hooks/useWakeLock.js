import { useState, useEffect, useRef, useCallback } from 'react';

export function useWakeLock(enabled = false) {
  const [isLocked, setIsLocked] = useState(false);
  const [isSupported, setIsSupported] = useState(false);
  const sentinelRef = useRef(null);
  const inFlightRef = useRef(false);

  useEffect(() => {
    setIsSupported(typeof navigator !== 'undefined' && 'wakeLock' in navigator && typeof navigator.wakeLock?.request === 'function');
  }, []);

  const requestLock = useCallback(async () => {
    if (typeof navigator === 'undefined' || !('wakeLock' in navigator)) return false;
    if (typeof document === 'undefined' || document.visibilityState !== 'visible') return false;
    if (sentinelRef.current && !sentinelRef.current.released) {
      setIsLocked(true);
      return true;
    }
    if (inFlightRef.current) return false;
    inFlightRef.current = true;
    try {
      const sentinel = await navigator.wakeLock.request('screen');
      sentinelRef.current = sentinel;
      setIsLocked(true);
      sentinel.addEventListener('release', () => {
        sentinelRef.current = null;
        setIsLocked(false);
      }, { once: true });
      return true;
    } catch {
      sentinelRef.current = null;
      setIsLocked(false);
      return false;
    } finally {
      inFlightRef.current = false;
    }
  }, []);

  const releaseLock = useCallback(async () => {
    if (sentinelRef.current) {
      try { await sentinelRef.current.release(); } catch {} finally {
        sentinelRef.current = null;
        setIsLocked(false);
      }
    }
  }, []);

  useEffect(() => {
    if (!enabled) {
      releaseLock();
      return undefined;
    }
    if (typeof document === 'undefined') return undefined;
    if (document.visibilityState === 'visible') requestLock();
    const onVisibility = () => {
      if (document.visibilityState === 'visible' && enabled) requestLock();
      else setIsLocked(false);
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      releaseLock();
    };
  }, [enabled, requestLock, releaseLock]);

  return { isSupported, isLocked, request: requestLock, release: releaseLock };
}

export default useWakeLock;
