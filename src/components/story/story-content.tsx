import type { Entry } from '@/content/archive';
import styles from './story-content.module.css';

/** "Sehat-" and "Sathi" join without a space. */
export const getTitle = ({ title: [first, second] }: Entry) => (first.endsWith('-') ? first + second : `${first} ${second}`);

/** The full text of one entry. Used in the dialog and on the plain text page. */
export function StoryContent({ entry, titleId }: { entry: Entry; titleId: string }) {
  return (
    <>
      <header>
        <p className={styles.date}>{entry.date}</p>
        <h2 id={titleId} className={styles.title}>
          {getTitle(entry)}
        </h2>
        <p className={styles.summary}>{entry.summary}</p>
        <ul className={styles.tags} aria-label="Topics">
          {entry.tags.map((tag) => (
            <li key={tag}>{tag}</li>
          ))}
        </ul>
      </header>
      {entry.story.map((section) => (
        <section key={section.heading} className={styles.section}>
          <h3>{section.heading}</h3>
          <div>
            {section.steps && (
              <ol className={styles.steps}>
                {section.steps.map((step) => (
                  <li key={step.label}>
                    <strong>{step.label}</strong>
                    <span>{step.detail}</span>
                  </li>
                ))}
              </ol>
            )}
            {section.notes && (
              <dl className={styles.notes}>
                {section.notes.map((note) => (
                  <div key={note.detail}>
                    <dt>{note.label}</dt>
                    <dd>{note.detail}</dd>
                  </div>
                ))}
              </dl>
            )}
            {section.paragraphs?.map((paragraph) => (
              <p key={paragraph}>{paragraph}</p>
            ))}
          </div>
        </section>
      ))}
      {entry.links && (
        <footer className={styles.links}>
          {entry.links.map((link) => (
            <a key={link.href} href={link.href} {...(link.href.startsWith('http') && { target: '_blank', rel: 'noreferrer' })}>
              {link.label}
            </a>
          ))}
        </footer>
      )}
    </>
  );
}
