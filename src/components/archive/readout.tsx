'use client';

import { useEffect, useRef } from 'react';
import { entries } from '@/content/archive';
import type { Look } from '@/lib/look';
import styles from './readout.module.css';

const CELLS = 8;
const TICK_MS = 240;
const NOISE = '0123456789ABCDEF·|/\\<>_-+#$%!?';

const pad = (value: number) => String(value).padStart(2, '0');
const scramble = (text: string) =>
  Array.from(text, (letter) => (' ·./'.includes(letter) || Math.random() > 0.4 ? letter : NOISE[Math.floor(Math.random() * NOISE.length)])).join('');

function describePhase(focus: number, adrift: boolean): string {
  if (adrift) return focus > 0.05 ? 'LEAVING' : 'IDLE';
  return focus > 0.9 ? 'FOCUSED' : 'APPROACHING';
}

interface ReadoutProps {
  look: Look;
  index: number;
  /** No sculpture is in view. */
  adrift: boolean;
  reducedMotion: boolean;
}

/** Small labels that show what the room is doing. Now and then one of them glitches. */
export function Readout({ look, index, adrift, reducedMotion }: ReadoutProps) {
  const list = useRef<HTMLUListElement>(null);

  useEffect(() => {
    let tick = 0;
    let before = look.yaw;
    const lines: string[] = [];
    const show = (cell: number, text: string, glitch = false) => {
      const element = list.current?.children[cell];
      if (!(element instanceof HTMLElement)) return;
      element.textContent = text;
      element.dataset.text = text;
      element.dataset.glitch = String(glitch);
    };
    const update = () => {
      tick += 1;
      const speed = Math.abs(look.yaw - before) / (TICK_MS / 1000);
      before = look.yaw;
      [
        'TASAWWUR',
        describePhase(look.focus, adrift),
        `SIG·${(tick % 4096).toString(16).padStart(3, '0').toUpperCase()}`,
        `LK.${pad(Math.round(look.focus * 100))}`,
        `Δ${speed.toFixed(2).replace('.', '·')}`,
        `N·${entries.length}/${entries.length}`,
        adrift ? '——————' : (entries[index]?.id ?? '').slice(-6).toUpperCase(),
        'SPATIAL',
      ].forEach((line, cell) => {
        if (lines[cell] === line) return;
        lines[cell] = line;
        show(cell, line);
      });
    };
    update();
    const timer = window.setInterval(update, TICK_MS);

    // Every label glitches in its own time.
    const timers = new Set<number>();
    const later = (action: () => void, time: number) => {
      const id = window.setTimeout(() => {
        timers.delete(id);
        action();
      }, time);
      timers.add(id);
    };
    const glitch = (cell: number) =>
      later(() => {
        show(cell, scramble(lines[cell] ?? ''), true);
        later(() => {
          show(cell, lines[cell] ?? '');
          glitch(cell);
        }, 90 + 70 * Math.random());
      }, 2400 + 4200 * Math.random());
    if (!reducedMotion) for (let cell = 0; cell < CELLS; cell += 1) glitch(cell);

    return () => {
      window.clearInterval(timer);
      timers.forEach((id) => window.clearTimeout(id));
    };
  }, [look, index, adrift, reducedMotion]);

  return (
    <ul ref={list} className={styles.readout} aria-hidden="true">
      {Array.from({ length: CELLS }, (_, cell) => (
        <li key={cell} />
      ))}
    </ul>
  );
}
