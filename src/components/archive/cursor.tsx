'use client';

import { useEffect, useRef } from 'react';
import styles from './cursor.module.css';

/** A dot in place of the mouse pointer. It trails a little and turns dark over bright sculptures. Touch screens never show it. */
export function Cursor({ reducedMotion }: { reducedMotion: boolean }) {
  const dot = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    let frame = 0;
    let mouse: { x: number; y: number } | null = null;
    // The dot follows a point that itself follows the mouse, which rounds off its path.
    const middle = { x: 0, y: 0 };
    const shown = { x: 0, y: 0 };
    const follow = () => {
      frame = requestAnimationFrame(follow);
      if (!mouse || !dot.current) return;
      const [first, second] = reducedMotion ? [1, 1] : [0.62, 0.5];
      middle.x += (mouse.x - middle.x) * first;
      middle.y += (mouse.y - middle.y) * first;
      shown.x += (middle.x - shown.x) * second;
      shown.y += (middle.y - shown.y) * second;
      dot.current.style.transform = `translate3d(${shown.x.toFixed(1)}px, ${shown.y.toFixed(1)}px, 0)`;
    };
    const move = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse' || !dot.current) return;
      // While the room holds the mouse, the pointer stands still.
      if (document.pointerLockElement) return;
      const next = { x: event.clientX, y: event.clientY };
      if (!mouse) {
        Object.assign(middle, next);
        Object.assign(shown, next);
      }
      mouse = next;
      dot.current.dataset.visible = 'true';
    };
    const hide = () => {
      mouse = null;
      if (dot.current) dot.current.dataset.visible = 'false';
    };
    frame = requestAnimationFrame(follow);
    window.addEventListener('pointermove', move);
    document.documentElement.addEventListener('pointerleave', hide);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('pointermove', move);
      document.documentElement.removeEventListener('pointerleave', hide);
    };
  }, [reducedMotion]);

  return <span ref={dot} className={styles.cursor} aria-hidden="true" />;
}
