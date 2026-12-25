'use client';

import gsap from 'gsap';
import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import { Tilt, type Turn } from '@/lib/tilt';

/** Turning the phone this far moves everything as far as it goes, in radians. */
const FULL_TURN = 0.3;
/** However the phone is held, that becomes the middle again after a few seconds. */
const RETURN_SECONDS = 5;

/** Where the homepage leans, from -1 to 1. x grows to the right, y downwards. */
export interface Lean {
  readonly x: number;
  readonly y: number;
}

interface LeanOptions {
  /** Something else covers the homepage. */
  paused: boolean;
  reducedMotion: boolean;
}

/**
 * Lets the head, the name and the side labels lean with the mouse, and on phones with the phone itself.
 * iPhones only allow that after a question, which they only show in answer to a tap: call `follow` from one.
 */
export function useLean(shell: RefObject<HTMLElement | null>, { paused, reducedMotion }: LeanOptions) {
  const [lean] = useState(() => ({ x: 0, y: 0 }));
  const resting = useRef(paused);
  const start = useRef<() => void>(() => undefined);

  useEffect(() => {
    resting.current = paused;
  }, [paused]);

  useEffect(() => {
    const element = shell.current;
    if (!element || reducedMotion) return;
    const goal = { x: 0, y: 0 };
    let tilt: Tilt | null = null;
    let asked = false;
    let stopped = false;

    const apply = () => {
      element.style.setProperty('--pointer-x', lean.x.toFixed(4));
      element.style.setProperty('--pointer-y', lean.y.toFixed(4));
    };
    const aim = (x: number, y: number) => {
      goal.x = gsap.utils.clamp(-1, 1, x);
      goal.y = gsap.utils.clamp(-1, 1, y);
      gsap.to(lean, { ...goal, duration: 0.9, ease: 'power3.out', overwrite: true, onUpdate: apply });
    };
    const point = (event: PointerEvent) => {
      // While the phone leads, a tap must not pull everything towards the finger.
      if (tilt && event.pointerType === 'touch') return;
      aim((event.clientX / window.innerWidth) * 2 - 1, (event.clientY / window.innerHeight) * 2 - 1);
    };
    const turn = ({ right, up, seconds }: Turn) => {
      if (resting.current) return;
      const left = Math.exp(-seconds / RETURN_SECONDS);
      // Lowering the right edge of the phone is like moving the mouse to the right.
      aim(goal.x * left - right / FULL_TURN, goal.y * left + up / FULL_TURN);
    };

    start.current = () => {
      // Laptops have no motion sensor.
      if (asked || !window.matchMedia('(pointer: coarse)').matches) return;
      asked = true;
      void Tilt.start(turn).then((result) => {
        if (!(result instanceof Tilt)) return;
        if (stopped) result.stop();
        else tilt = result;
      });
    };
    if (!Tilt.asks()) start.current();

    window.addEventListener('pointermove', point);
    return () => {
      stopped = true;
      start.current = () => undefined;
      tilt?.stop();
      window.removeEventListener('pointermove', point);
      gsap.killTweensOf(lean);
    };
  }, [shell, lean, reducedMotion]);

  const follow = useCallback(() => start.current(), []);
  return { lean: lean as Lean, follow };
}
