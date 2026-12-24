'use client';

import { useEffect, useMemo, useRef } from 'react';
import { dissolveOrder, TYPING, typingSchedule } from '@/lib/typing';
import styles from './intro-text.module.css';

interface IntroTextProps {
  text: string;
  reducedMotion: boolean;
  /** Called once the text has typed out and scattered away. */
  onDone: () => void;
}

export function IntroText({ text, reducedMotion, onDone }: IntroTextProps) {
  const root = useRef<HTMLParagraphElement>(null);
  const cursor = useRef<HTMLElement>(null);
  const characters = useMemo(() => [...text], [text]);

  useEffect(() => {
    const letters = [...(root.current?.querySelectorAll<HTMLElement>('[data-letter]') ?? [])];
    const block = cursor.current;
    if (!block) return;

    if (reducedMotion) {
      for (const letter of letters) letter.style.opacity = '1';
      const timer = window.setTimeout(onDone, 1600);
      return () => window.clearTimeout(timer);
    }

    const schedule = typingSchedule(text);
    const scatter = dissolveOrder(letters.length);
    const typedAt = TYPING.delay + TYPING.duration;
    const dissolveAt = typedAt + TYPING.hold;
    const start = performance.now();
    let frame = 0;
    let shown = -1;

    const tick = (now: number) => {
      const elapsed = (now - start) / 1000;
      if (elapsed < dissolveAt) {
        const progress = (elapsed - TYPING.delay) / TYPING.duration;
        let count = 0;
        while (count < letters.length && (schedule[count] ?? 1) <= progress) count += 1;
        if (count !== shown) {
          letters.forEach((letter, index) => (letter.style.opacity = index < count ? '1' : '0'));
          letters[Math.max(0, count - 1)]?.after(block);
          shown = count;
        }
      } else {
        const progress = (elapsed - dissolveAt) / TYPING.dissolve;
        block.style.opacity = '0';
        letters.forEach((letter, index) => {
          if ((scatter[index] ?? 0) < progress) letter.style.opacity = '0';
        });
        if (progress >= 1) {
          onDone();
          return;
        }
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [text, reducedMotion, onDone]);

  return (
    <p ref={root} className={styles.intro}>
      <span className="visually-hidden">{text}</span>
      <span aria-hidden="true">
        {characters.map((character, index) => (
          <span key={index} data-letter="" className={styles.letter}>
            {character}
          </span>
        ))}
        <i ref={cursor} className={styles.cursor} />
      </span>
    </p>
  );
}
