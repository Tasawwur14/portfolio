'use client';

import { useEffect, useRef, useState } from 'react';
import styles from './grid.module.css';

/** Two tiles of the grid picture. */
const COLUMN = 336;
const DIMMEST = 0.08;
const BRIGHTEST = 0.72;

/** Slow noise from 0 to 1, different for every column. */
const drift = (column: number, seconds: number) =>
  0.5 + 0.26 * Math.sin(seconds * 0.42 + column * 1.9) + 0.24 * Math.sin(seconds * 0.27 - column * 3.7 + 1.3);

/** The fine grid over the room. Its columns brighten and dim slowly, each in its own time. */
export function Grid({ reducedMotion }: { reducedMotion: boolean }) {
  const [columns] = useState(() => Math.ceil(window.screen.width / COLUMN) + 1);
  const grid = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let frame = 0;
    const update = (now: number) => {
      Array.from(grid.current?.children ?? []).forEach((column, at) => {
        const light = drift(at, now / 1000);
        (column as HTMLElement).style.opacity = (DIMMEST + (BRIGHTEST - DIMMEST) * light).toFixed(3);
      });
      if (!reducedMotion) frame = requestAnimationFrame(update);
    };
    frame = requestAnimationFrame(update);
    return () => cancelAnimationFrame(frame);
  }, [reducedMotion]);

  return (
    <div ref={grid} className={styles.grid} aria-hidden="true">
      {Array.from({ length: columns }, (_, at) => (
        <span key={at} />
      ))}
    </div>
  );
}
