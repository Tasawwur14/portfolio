'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { Look } from '@/lib/look';
import { Tilt, type TiltProblem } from '@/lib/tilt';

export type TiltState = 'off' | 'starting' | 'on' | TiltProblem;

const NOTICE_MS = 6000;

const notices: Partial<Record<TiltState, string>> = {
  on: 'Move your phone to look around. Dragging still works.',
  insecure: 'Phone motion only works on a secure address, one that starts with https. You can still drag to look around.',
  blocked: 'Motion access was declined. To allow it, close this tab, open the site again and choose Allow. You can still drag.',
  missing: 'This device doesn’t share a motion sensor. You can still drag to look around.',
};

/** Lets the visitor look around by moving the phone. Dragging, buttons and arrow keys keep working. */
export function useTilt(look: Look, paused: boolean) {
  // Laptops have no motion sensor, so the choice only shows on devices used by touch.
  const [offered] = useState(() => window.matchMedia('(pointer: coarse)').matches);
  const [state, setState] = useState<TiltState>('off');
  const [notice, setNotice] = useState('');
  const tilt = useRef<Tilt | null>(null);
  const resting = useRef(paused);
  const mounted = useRef(true);

  useEffect(() => {
    resting.current = paused;
  }, [paused]);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      tilt.current?.stop();
      tilt.current = null;
    };
  }, []);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(''), NOTICE_MS);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const toggle = useCallback(async () => {
    if (state === 'starting') return;
    if (tilt.current) {
      tilt.current.stop();
      tilt.current = null;
      look.level();
      setState('off');
      setNotice('');
      return;
    }
    setState('starting');
    const result = await Tilt.start(({ yaw, pitch, roll }) => {
      if (!resting.current) look.tilt(yaw, pitch, roll);
    });
    if (!mounted.current) {
      if (result instanceof Tilt) result.stop();
      return;
    }
    if (result instanceof Tilt) tilt.current = result;
    const next = result instanceof Tilt ? 'on' : result;
    setState(next);
    setNotice(notices[next] ?? '');
  }, [look, state]);

  return { offered, on: state === 'on', notice, toggle };
}
