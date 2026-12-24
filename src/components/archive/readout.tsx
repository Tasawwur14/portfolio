'use client';

import { useEffect, useRef, type RefObject } from 'react';
import { entries } from '@/content/archive';
import type { Look } from '@/lib/look';
import styles from './readout.module.css';

const CELLS = 8;
const TICK_MS = 120;
const GLITCH_CHANCE = 0.07;
const NOISE = '#%&/<>*+=~';

const pad = (value: number, length = 2) => String(value).padStart(length, '0');
const toDegrees = (angle: number) => Math.round((angle * 180) / Math.PI);
const scramble = (text: string) =>
  Array.from(text, (letter) => (Math.random() < 0.4 ? NOISE[Math.floor(Math.random() * NOISE.length)] : letter)).join('');

interface ReadoutProps {
  look: Look;
  index: number;
  /** No sculpture is in view. */
  adrift: boolean;
  formed: RefObject<number>;
  reducedMotion: boolean;
}

/** Small labels that show what the room is doing: where the visitor looks and how far the sculpture has gathered. */
export function Readout({ look, index, adrift, formed, reducedMotion }: ReadoutProps) {
  const list = useRef<HTMLUListElement>(null);

  useEffect(() => {
    let before = look.yaw;
    const timer = window.setInterval(() => {
      const cells = list.current?.children;
      if (!cells) return;
      const done = formed.current ?? 0;
      const speed = Math.abs(look.yaw - before) / (TICK_MS / 1000);
      before = look.yaw;
      const heading = ((toDegrees(look.yaw) % 360) + 360) % 360;
      const lines = [
        'TASAWWUR',
        adrift ? 'SEARCHING' : done < 0.55 ? 'APPROACHING' : 'FOCUSED',
        `YAW·${pad(heading, 3)}`,
        `FORM.${pad(Math.round(done * 100), 3)}`,
        `Δ${speed.toFixed(2).replace('.', '·')}`,
        `N·${adrift ? '--' : pad(index + 1)}/${pad(entries.length)}`,
        `PITCH·${toDegrees(look.pitch)}`,
        'SPATIAL',
      ];
      const broken = !reducedMotion && Math.random() < GLITCH_CHANCE ? Math.floor(Math.random() * CELLS) : -1;
      lines.forEach((line, at) => {
        const cell = cells[at];
        if (!(cell instanceof HTMLElement)) return;
        const text = at === broken ? scramble(line) : line;
        if (cell.textContent !== text) cell.textContent = text;
        cell.dataset.glitch = String(at === broken);
      });
    }, TICK_MS);
    return () => window.clearInterval(timer);
  }, [look, index, adrift, formed, reducedMotion]);

  return (
    <ul ref={list} className={styles.readout} aria-hidden="true">
      {Array.from({ length: CELLS }, (_, cell) => (
        <li key={cell} />
      ))}
    </ul>
  );
}
