'use client';

import { useEffect, useState, type CSSProperties } from 'react';
import type { Entry } from '@/content/archive';
import styles from './archive.module.css';
import { SculpturePicture } from './sculpture-picture';

/** Room for the dash after a title's first line, counted in letters. */
const DASH_LETTERS = 1.8;
const SHORTEST_MS = 4500;
const MS_PER_LETTER = 65;

const pad = (value: number) => String(value).padStart(2, '0');

/** One sentence at a time, with time to read each. All of them stay in the page for screen readers. */
function Sentences({ text, still }: { text: string; still: boolean }) {
  const sentences = text.match(/.+?[.!?](?=\s|$)/g) ?? [text];
  const [at, setAt] = useState(0);
  const current = sentences[at] ?? '';
  const turns = !still && sentences.length > 1;

  useEffect(() => {
    if (!turns) return;
    const timer = window.setTimeout(() => setAt((at + 1) % sentences.length), Math.max(SHORTEST_MS, current.length * MS_PER_LETTER));
    return () => window.clearTimeout(timer);
  }, [turns, at, sentences.length, current.length]);

  return (
    <>
      <div aria-hidden="true">
        <span>In short</span>
        {turns && (
          <span>
            {pad(at + 1)} / {pad(sentences.length)}
          </span>
        )}
      </div>
      <p className={turns ? styles.sentences : undefined}>
        {turns
          ? sentences.map((sentence, index) => (
              <span key={sentence} data-current={index === at}>
                {sentence.trim()}{' '}
              </span>
            ))
          : text}
      </p>
    </>
  );
}

interface PanelProps {
  entry: Entry;
  number: number;
  reducedMotion: boolean;
  onRead: () => void;
}

/** The words beside a sculpture. They appear part by part as it becomes complete. */
export function Panel({ entry, number, reducedMotion, onRead }: PanelProps) {
  const lines = entry.title.map((line) => line.split(' '));
  return (
    <div className={styles.panel}>
      <SculpturePicture id={entry.id} className={styles.picture} />
      <p className={styles.code}>
        {pad(number)} · {entry.date}
      </p>
      <h2
        className={styles.title}
        style={{ '--letters': Math.max(entry.title[0].length + DASH_LETTERS, entry.title[1].length) } as CSSProperties}
        aria-live="polite"
        aria-label={entry.title.join(' ')}
      >
        {lines.map((words, line) => (
          <span key={line} className={styles.line} aria-hidden="true">
            {words.map((word, at) => (
              <span key={at} className={styles.word} style={{ '--word': at + (line > 0 ? lines[0]!.length : 0) } as CSSProperties}>
                {word}
              </span>
            ))}
          </span>
        ))}
      </h2>
      <ul className={styles.tags} aria-label="Topics">
        {entry.tags.map((tag, at) => (
          <li key={tag} style={{ transitionDelay: `${120 + at * 45}ms` }}>
            {tag}
          </li>
        ))}
      </ul>
      <div className={styles.summary}>
        <Sentences text={entry.summary} still={reducedMotion} />
        <button type="button" onClick={onRead}>
          {entry.id === 'contact' ? 'Contact details' : 'Read more'} <span aria-hidden="true">→</span>
        </button>
      </div>
    </div>
  );
}
