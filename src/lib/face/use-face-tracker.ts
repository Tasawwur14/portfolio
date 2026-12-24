import { useCallback, useEffect, useState } from 'react';
import { FaceTracker, type TrackingStatus } from './face-tracker';

/** Runs the camera only while `active` is true. */
export function useFaceTracker(active: boolean) {
  const [tracker, setTracker] = useState<FaceTracker | null>(null);
  const [status, setStatus] = useState<TrackingStatus>('requesting');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!active) return;
    const next = new FaceTracker(setStatus);
    // Waits one tick so React's development double-mount does not ask for the camera twice.
    const timer = window.setTimeout(() => {
      setStatus('requesting');
      setTracker(next);
      void next.start();
    });
    return () => {
      window.clearTimeout(timer);
      next.stop();
      setTracker(null);
    };
  }, [active, attempt]);

  const retry = useCallback(() => setAttempt((count) => count + 1), []);
  return { tracker, status, retry };
}
