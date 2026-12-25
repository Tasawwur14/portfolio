'use client';

import { useEffect, useRef } from 'react';
import type { Slap } from '@/components/portrait/liquid';

const EDGE = 6;
/** Pixels per millisecond. */
const FAST = 0.45;
const PAUSE_MS = 550;

type Side = readonly [number, number];

function findSide(x: number, y: number): Side | null {
  if (x <= EDGE) return [-1, 0];
  if (x >= window.innerWidth - EDGE) return [1, 0];
  if (y <= EDGE) return [0, 1];
  if (y >= window.innerHeight - EDGE) return [0, -1];
  return null;
}

/** Notices when the mouse is thrown against a side of the screen. The picture then ripples from there. */
export function useEdgeSlap(enabled: boolean) {
  const slap = useRef<Slap | null>(null);

  useEffect(() => {
    if (!enabled) return;
    const last = { x: 0, y: 0, time: 0 };
    const speed = { x: 0, y: 0 };
    let before: Side | null = null;
    const move = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse' || document.pointerLockElement) return;
      const { clientX: x, clientY: y } = event;
      const now = performance.now();
      const time = Math.max(1, now - last.time);
      speed.x = speed.x * 0.68 + ((x - last.x) / time) * 0.32;
      speed.y = speed.y * 0.68 + ((y - last.y) / time) * 0.32;
      Object.assign(last, { x, y, time: now });
      const side = findSide(x, y);
      const arrived = side !== null && side.join() !== before?.join();
      before = side;
      // Up is negative on the screen and positive in the picture.
      if (!arrived || speed.x * side[0] - speed.y * side[1] <= FAST) return;
      if (now - (slap.current?.at ?? -Infinity) <= PAUSE_MS) return;
      slap.current = { at: now, side, along: side[0] === 0 ? x / window.innerWidth : 1 - y / window.innerHeight };
    };
    window.addEventListener('pointermove', move);
    return () => window.removeEventListener('pointermove', move);
  }, [enabled]);

  return slap;
}
