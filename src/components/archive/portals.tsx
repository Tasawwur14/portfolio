'use client';

import { useEffect, useRef, type RefObject } from 'react';
import { entries } from '@/content/archive';
import type { Look } from '@/lib/look';
import styles from './portals.module.css';

const REST_MS = 900;

interface PortalsProps {
  look: Look;
  /** The sculpture in view, or null between them. */
  index: number | null;
  /** How complete the current sculpture is. Its own circle fades as it gathers. */
  formed: RefObject<number>;
  onEnter: (index: number) => void;
}

/**
 * A circle where each of the other sculptures stands. Clicking one, or resting the mouse on it, turns
 * towards that sculpture. The buttons in the dock do the same for keyboards and screen readers.
 */
export function Portals({ look, index, formed, onEnter }: PortalsProps) {
  const list = useRef<HTMLDivElement>(null);
  const rest = useRef(0);

  useEffect(() => {
    let frame = 0;
    const place = () => {
      frame = requestAnimationFrame(place);
      const circles = list.current?.children;
      if (!circles) return;
      const aspect = window.innerWidth / window.innerHeight;
      entries.forEach((_, at) => {
        const circle = circles[at];
        if (!(circle instanceof HTMLElement)) return;
        const { x, y } = look.locate(at, aspect);
        const visible = x > 0 && x < 1 && y > 0 && y < 1;
        const opacity = !visible ? 0 : at === index ? Math.max(0, 1 - (formed.current ?? 0) * 3) : 1;
        circle.style.opacity = String(opacity);
        circle.style.visibility = opacity > 0 ? 'visible' : 'hidden';
        circle.style.pointerEvents = at === index ? 'none' : 'auto';
        circle.style.transform = `translate3d(${(x * 100).toFixed(2)}vw, ${(y * 100).toFixed(2)}vh, 0) translate(-50%, -50%)`;
      });
    };
    frame = requestAnimationFrame(place);
    return () => cancelAnimationFrame(frame);
  }, [look, index, formed]);

  useEffect(() => () => window.clearTimeout(rest.current), [index]);

  return (
    <div ref={list} className={styles.portals} aria-hidden="true">
      {entries.map((entry, at) => (
        <button
          key={entry.id}
          type="button"
          tabIndex={-1}
          onClick={() => {
            window.clearTimeout(rest.current);
            onEnter(at);
          }}
          onPointerMove={(event) => {
            // A circle that drifts under a mouse at rest must not turn the view.
            if (event.pointerType !== 'mouse' || (event.movementX === 0 && event.movementY === 0)) return;
            window.clearTimeout(rest.current);
            rest.current = window.setTimeout(() => onEnter(at), REST_MS);
          }}
          onPointerLeave={() => window.clearTimeout(rest.current)}
        >
          <span>{entry.title.join(' ')}</span>
        </button>
      ))}
    </div>
  );
}
