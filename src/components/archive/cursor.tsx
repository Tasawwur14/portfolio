'use client';

import { useEffect, useRef } from 'react';
import styles from './cursor.module.css';

/** A dot in place of the mouse pointer. It turns dark over bright sculptures. Touch screens never show it. */
export function Cursor() {
  const dot = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const show = (event: PointerEvent) => {
      const element = dot.current;
      if (!element || event.pointerType !== 'mouse') return;
      element.style.transform = `translate3d(${event.clientX}px, ${event.clientY}px, 0)`;
      element.dataset.visible = 'true';
    };
    const hide = () => {
      if (dot.current) dot.current.dataset.visible = 'false';
    };
    window.addEventListener('pointermove', show);
    document.documentElement.addEventListener('pointerleave', hide);
    return () => {
      window.removeEventListener('pointermove', show);
      document.documentElement.removeEventListener('pointerleave', hide);
    };
  }, []);

  return <span ref={dot} className={styles.cursor} aria-hidden="true" />;
}
