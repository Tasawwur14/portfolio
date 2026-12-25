'use client';

import { useEffect, useRef } from 'react';
import { entries } from '@/content/archive';
import type { Look, Spot } from '@/lib/look';
import styles from './portals.module.css';
import { isStacked, STACKED_LIFT } from './room';

/** A tap or click this close to a circle's centre counts, in pixels. */
const TOUCH_SIZE = 34;
/** The share of the screen's width that a sculpture's text takes up. */
const TEXT_WIDTH = 0.4;

function locateOnScreen(look: Look, index: number): Spot {
  const spot = look.locate(index, window.innerWidth / window.innerHeight);
  return isStacked(window.innerWidth, window.innerHeight) ? { ...spot, y: spot.y - STACKED_LIFT } : spot;
}

/** The sculpture whose circle was clicked, if any. */
export function findPortal(look: Look, x: number, y: number): number | null {
  const found = entries.findIndex((_, index) => {
    const spot = locateOnScreen(look, index);
    return spot.ahead && Math.hypot(spot.x * window.innerWidth - x, spot.y * window.innerHeight - y) < TOUCH_SIZE;
  });
  return found < 0 ? null : found;
}

interface PortalsProps {
  look: Look;
  reducedMotion: boolean;
}

/**
 * A breathing circle where each sculpture stands, brightest on the closest one. If none of them is on
 * the screen, an arrow points the way. The buttons in the dock do the same for keyboards.
 */
export function Portals({ look, reducedMotion }: PortalsProps) {
  const list = useRef<HTMLDivElement>(null);
  const arrow = useRef<SVGSVGElement>(null);

  useEffect(() => {
    let frame = 0;
    const strength = entries.map(() => 0);
    const place = (now: number) => {
      frame = requestAnimationFrame(place);
      const circles = list.current?.children;
      if (!circles || !arrow.current) return;
      const seconds = now / 1000;
      const { nearest, focus } = look;
      entries.forEach((_, at) => {
        const circle = circles[at];
        if (!(circle instanceof HTMLElement)) return;
        const { x, y, ahead } = locateOnScreen(look, at);
        const visible = ahead && x > -0.02 && x < 1.02 && y > -0.02 && y < 1.02;
        // Circles ease in and out at the sides of the screen.
        strength[at] = visible ? Math.min(1, (strength[at] ?? 0) + 0.06) : 0;
        const pulse = reducedMotion ? 0.86 : 0.72 + 0.28 * Math.sin(seconds * 1.4 + at * 3.9);
        // Where the text stands on the left, circles give way to it.
        const covered = x < TEXT_WIDTH && !isStacked(window.innerWidth, window.innerHeight);
        const own = at === nearest || covered ? Math.max(0, 1 - focus * 1.15) : 1;
        circle.style.setProperty('--ring', (pulse * (at === nearest ? 0.72 : 0.5) * own * strength[at]!).toFixed(3));
        circle.style.setProperty('--dot', ((at === nearest ? 0.9 : 0.6) * own * strength[at]!).toFixed(3));
        circle.style.visibility = strength[at]! > 0 && own > 0.02 ? 'visible' : 'hidden';
        circle.style.transform = `translate3d(${(x * 100).toFixed(2)}vw, ${(y * window.innerHeight).toFixed(1)}px, 0) translate(-50%, -50%)`;
      });

      const { x, y, ahead } = locateOnScreen(look, nearest);
      const outside = !ahead || x < 0 || x > 1 || y < 0 || y > 1;
      const across = (x - 0.5) * window.innerWidth;
      const down = (y - 0.5) * window.innerHeight;
      const length = Math.hypot(across, down) || 1;
      const reach = Math.min(window.innerWidth, window.innerHeight) * 0.42;
      arrow.current.style.opacity = outside ? String(0.45 * Math.max(0, 1 - 1.35 * focus)) : '0';
      if (outside) {
        const angle = Math.atan2(down, across);
        arrow.current.style.transform = `translate(-50%, -50%) translate3d(${((across / length) * reach).toFixed(1)}px, ${((down / length) * reach).toFixed(1)}px, 0) rotate(${angle.toFixed(3)}rad)`;
      }
    };
    frame = requestAnimationFrame(place);
    return () => cancelAnimationFrame(frame);
  }, [look, reducedMotion]);

  return (
    <div className={styles.portals} aria-hidden="true">
      <div ref={list}>
        {entries.map((entry) => (
          <span key={entry.id} />
        ))}
      </div>
      <svg ref={arrow} viewBox="0 0 42 18" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">
        <path d="M2 9h32M26 3l8 6-8 6" />
      </svg>
    </div>
  );
}
