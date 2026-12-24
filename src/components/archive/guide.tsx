'use client';

import { useEffect, useRef } from 'react';
import styles from './guide.module.css';

const steps = [
  { label: 'Drag', hint: 'Hold and move to look anywhere: around, up and down', icon: 'M14 4v7M14 17v7M4 14h7M17 14h7M14 11a3 3 0 1 0 .01 0' },
  { label: 'Scroll', hint: 'Turn to the next sculpture. Arrow keys work too', icon: 'M14 4a5 5 0 0 1 5 5v10a5 5 0 0 1-10 0V9a5 5 0 0 1 5-5ZM14 9v4' },
  { label: 'Target', hint: 'Bring a ring to the centre to reveal its sculpture', icon: 'M14 5a9 9 0 1 0 .01 0M14 2v5M14 21v5M2 14h5M21 14h5M14 13.500a.5.5 0 1 0 .01 0' },
  { label: 'Tour', hint: 'Click a finished sculpture to fly around it', icon: 'm9 5 11 10.500-6 .6-2.700 5.900L9 5ZM14 16l3.500 6' },
] as const;

export function Guide({ canTour, onClose }: { canTour: boolean; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);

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
      <button type="button" className={styles.begin} onClick={onClose}>
        Explore the archive <span aria-hidden="true">→</span>
      </button>
    </dialog>
  );
}
