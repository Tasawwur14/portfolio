'use client';

import { useEffect, useRef, useState } from 'react';
import type { FaceTracker, TrackingStatus } from '@/lib/face/face-tracker';
import styles from './face-controls.module.css';

type Side = 'left' | 'right';

export interface FaceAction {
  label: string;
  /** Completes a sentence such as "Turn left and hold to …". */
  action: string;
  onSelect: () => void;
}

interface FaceControlsProps {
  tracker: FaceTracker | null;
  status: TrackingStatus;
  /** Head turns do nothing while something else is open. */
  paused: boolean;
  left: FaceAction;
  right: FaceAction;
  onRetry: () => void;
  onClassic: () => void;
}

/** Radians. Turning past `pick` selects a side, and it lets go under `release`. */
const YAW = { pick: 0.2, release: 0.12 } as const;
const HOLD_MS = 1650;
const SETTLE_MS = 1200;
const TIP_MS = 4500;

const failures: Partial<Record<TrackingStatus, string>> = {
  denied: 'The camera is blocked. You can allow it in your browser’s address bar.',
  unavailable: 'No camera was found on this device.',
  error: 'The camera could not start.',
};

const waiting: Partial<Record<TrackingStatus, string>> = {
  requesting: 'Allow the camera to see yourself in particles.',
  preparing: 'Getting your portrait ready.',
  searching: 'Look at the camera. Your portrait will appear by itself.',
};

export function FaceControls({ tracker, status, paused, left, right, onRetry, onClassic }: FaceControlsProps) {
  const [side, setSide] = useState<Side | null>(null);
  const [tip, setTip] = useState(0);
  const buttons = useRef<Record<Side, HTMLButtonElement | null>>({ left: null, right: null });
  const select = useRef({ left: left.onSelect, right: right.onSelect });

  useEffect(() => {
    select.current = { left: left.onSelect, right: right.onSelect };
  }, [left.onSelect, right.onSelect]);

  const tips = [
    'Look straight ahead to begin.',
    `Turn left and hold to ${left.action}.`,
    `Turn right and hold to ${right.action}.`,
  ];

  useEffect(() => {
    if (status !== 'tracking' || !tracker || paused) return;
    let current: Side | null = null;
    let progress = 0;
    // After a choice, the visitor has to face forward before turning counts again.
    let armed = false;
    let before = performance.now();
    const startedAt = before;
    let frame = 0;

    const show = (which: Side, value: number) => buttons.current[which]?.style.setProperty('--dwell', value.toFixed(3));

    const tick = (now: number) => {
      const elapsed = Math.min(100, now - before);
      before = now;
      const yaw = tracker.frame?.yaw ?? 0;
      const turned = Math.abs(yaw);
      const facing: Side = yaw < 0 ? 'left' : 'right';
      if (turned < YAW.release) armed = true;
      const holds = current === facing && turned > YAW.release;
      const starts = turned > YAW.pick && armed && now - startedAt > SETTLE_MS;
      const next = holds ? current : starts ? facing : null;
      if (next !== current) {
        if (current) show(current, 0);
        current = next;
        progress = 0;
        setSide(next);
      }
      if (current) {
        progress = Math.min(1, progress + elapsed / HOLD_MS);
        show(current, progress);
        if (progress >= 1) {
          const chosen = current;
          show(chosen, 0);
          current = null;
          progress = 0;
          armed = false;
          setSide(null);
          select.current[chosen]();
        }
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      show('left', 0);
      show('right', 0);
      setSide(null);
    };
  }, [status, tracker, paused]);

  useEffect(() => {
    if (status !== 'tracking' || side) return;
    const timer = window.setInterval(() => setTip((current) => (current + 1) % 3), TIP_MS);
    return () => window.clearInterval(timer);
  }, [status, side]);

  const failed = failures[status];
  const message =
    failed ??
    waiting[status] ??
    (side ? `Keep looking ${side} to ${side === 'left' ? left.action : right.action}.` : tips[tip]);

  return (
    <>
      <div className={styles.actions}>
        {(['left', 'right'] as const).map((which) => (
          <button
            key={which}
            ref={(element) => {
              buttons.current[which] = element;
            }}
            type="button"
            data-active={side === which}
            onClick={which === 'left' ? left.onSelect : right.onSelect}
          >
            {which === 'left' ? left.label : right.label}
            <i aria-hidden="true" />
          </button>
        ))}
      </div>
      <section className={styles.guide} aria-label="Facial navigation">
        <p className={styles.heading}>
          <i data-on={status === 'tracking'} aria-hidden="true" />
          {status === 'tracking' ? 'YOUR FACE IS THE CONTROLLER' : 'CAMERA NAVIGATION'}
          {status === 'tracking' && <span aria-hidden="true">{`0${tip + 1} / 03`}</span>}
        </p>
        <p key={message} className={styles.message} aria-live={status === 'tracking' && !side ? 'off' : 'polite'}>
          {message}
        </p>
        <div className={styles.options}>
          {failed && (
            <button type="button" onClick={onRetry}>
              Try again
            </button>
          )}
          {status !== 'tracking' && (
            <button type="button" onClick={onClassic}>
              Continue without camera
            </button>
          )}
        </div>
      </section>
    </>
  );
}
