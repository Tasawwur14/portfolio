'use client';

import { useEffect, useRef } from 'react';
import type { Entry } from '@/content/archive';
import { StoryContent } from './story-content';
import styles from './story.module.css';

/** The full text of one entry, over whatever was on screen. Esc or a click outside closes it. */
export function Story({ entry, onClose }: { entry: Entry; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);

  return (
    <dialog
      ref={dialog}
      className={styles.dialog}
      aria-labelledby="story-title"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => event.target === event.currentTarget && onClose()}
    >
      <article className={styles.sheet}>
        <button type="button" className={styles.close} onClick={onClose}>
          Close <span aria-hidden="true">×</span>
        </button>
        <StoryContent entry={entry} titleId="story-title" />
      </article>
    </dialog>
  );
}
