'use client';

import { useEffect, useRef } from 'react';
import styles from './guide.module.css';

const icons = {
  drag: 'M14 4v7M14 17v7M4 14h7M17 14h7M14 11a3 3 0 1 0 .01 0',
  scroll: 'M14 4a5 5 0 0 1 5 5v10a5 5 0 0 1-10 0V9a5 5 0 0 1 5-5ZM14 9v4',
  arrows: 'M11 8 5 14l6 6M5 14h18M17 8l6 6-6 6',
  target: 'M14 5a9 9 0 1 0 .01 0M14 2v5M14 21v5M2 14h5M21 14h5M14 13.500a.5.5 0 1 0 .01 0',
  tour: 'm9 5 11 10.500-6 .6-2.700 5.900L9 5ZM14 16l3.500 6',
} as const;

const mouseSteps = [
  { label: 'Drag', hint: 'Hold and move to look anywhere: around, up and down', icon: icons.drag },
  { label: 'Scroll', hint: 'Turn to the next sculpture. Arrow keys work too', icon: icons.scroll },
  { label: 'Target', hint: 'Bring a ring to the centre to reveal its sculpture', icon: icons.target },
  { label: 'Tour', hint: 'Click a finished sculpture to fly around it', icon: icons.tour },
] as const;

const touchSteps = [
  { label: 'Drag', hint: 'Swipe to look anywhere: around, up and down', icon: icons.drag },
  { label: 'Arrows', hint: 'Turn to the next sculpture, or tap a ring', icon: icons.arrows },
  { label: 'Target', hint: 'Bring a ring to the target to reveal its sculpture', icon: icons.target },
  { label: 'Tour', hint: 'Tap a finished sculpture to fly around it', icon: icons.tour },
] as const;

interface GuideProps {
  canTour: boolean;
  /** Describes gestures for fingers instead of a mouse. */
  touch: boolean;
  /** Starts looking around by moving the phone. Left out when that isn't on offer. */
  onMove?: () => void;
  onClose: () => void;
}

export function Guide({ canTour, touch, onMove, onClose }: GuideProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const steps = touch ? touchSteps : mouseSteps;

  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);

  return (
    <dialog
      ref={dialog}
      className={styles.dialog}
      aria-labelledby="guide-title"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      <button type="button" className={styles.dismiss} onClick={onClose} aria-label="Close the guide">
        <svg viewBox="0 0 16 16" stroke="currentColor" aria-hidden="true">
          <path d="m3 3 10 10M13 3 3 13" />
        </svg>
      </button>
      <h2 id="guide-title">How to navigate</h2>
      <p className={styles.lead}>Every sculpture is a part of my work.</p>
      <ul>
        {steps.filter((step) => canTour || step.label !== 'Tour').map((step) => (
          <li key={step.label}>
            <svg viewBox="0 0 28 28" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d={step.icon} />
            </svg>
            <strong>{step.label}</strong>
            <span>{step.hint}</span>
          </li>
        ))}
      </ul>
      <div className={styles.actions}>
        {onMove && (
          <button type="button" className={styles.move} onClick={onMove}>
            Look around by moving your phone
          </button>
        )}
        <button type="button" className={styles.begin} onClick={onClose}>
          Explore the archive <span aria-hidden="true">→</span>
        </button>
      </div>
    </dialog>
  );
}
