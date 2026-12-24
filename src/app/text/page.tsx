import type { Metadata } from 'next';
import Link from 'next/link';
import { StoryContent } from '@/components/story/story-content';
import { entries } from '@/content/archive';
import { credits } from '@/content/credits';
import { site } from '@/content/site';
import styles from './text.module.css';

export const metadata: Metadata = {
  title: 'Everything as plain text',
  description: `Projects, experience and contact details of ${site.name}, ${site.role} in ${site.city}, on one simple page.`,
};

/** The whole archive without 3D, sound or JavaScript. */
export default function TextPage() {
  return (
    <main className={styles.page}>
      <nav aria-label="Main">
        <Link href="/#home">← Back to the experience</Link>
      </nav>
      <h1>
        {site.name}, {site.role}
      </h1>
      {entries.map((entry) => (
        <article key={entry.id} aria-labelledby={entry.id}>
          <StoryContent entry={entry} titleId={entry.id} />
        </article>
      ))}
      <footer className={styles.credits}>
        <h2>Credits</h2>
        <ul>
          {credits.map((credit) => (
            <li key={credit.label}>
              {credit.label}: {credit.text}.{' '}
              <a href={credit.href} target="_blank" rel="noreferrer">
                {credit.link}
              </a>
            </li>
          ))}
        </ul>
      </footer>
    </main>
  );
}
