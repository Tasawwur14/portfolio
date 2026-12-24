import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { Backdrop, EdgeLabels, Header } from '@/components/chrome/chrome';
import { getTitle } from '@/components/story/story-content';
import { entries } from '@/content/archive';
import { site } from '@/content/site';
import { skills } from '@/content/technology';
import styles from './technology.module.css';

export const metadata: Metadata = {
  title: 'Technology',
  description: `The languages, frameworks and tools ${site.name} works with, and the projects they were used in.`,
};

export default function TechnologyPage() {
  return (
    <div className={styles.page}>
      <div className={styles.backdrop}>
        <Backdrop />
      </div>
      <div className={styles.chrome}>
        <Header>
          <Link href="/#case-study">Case study</Link>
          <Link href="/technology/" aria-current="page">
            Technology
          </Link>
          <Link href="/#archive">Explore projects</Link>
        </Header>
        <EdgeLabels />
      </div>
      <main className={styles.content}>
        <div className={styles.intro}>
          <p>What I work with</p>
          <h1>Technology</h1>
          <p>From the screen in your hand to the server behind it. These are my tools, and the work I have done with them.</p>
        </div>
        {skills.map((skill) => {
          const project = entries.find((entry) => entry.id === skill.proof);
          return (
            <section key={skill.title} className={styles.skill}>
              <Image src={`/technology/${skill.proof}.jpg`} alt={skill.alt} width={1430} height={805} unoptimized />
              <div>
                <h2>{skill.title}</h2>
                {skill.paragraphs.map((paragraph) => (
                  <p key={paragraph}>{paragraph}</p>
                ))}
                <ul aria-label={`Tools for ${skill.title.toLowerCase()}`}>
                  {skill.tools.map((tool) => (
                    <li key={tool}>{tool}</li>
                  ))}
                </ul>
                {project && (
                  <Link href={`/#archive/${project.id}`}>
                    {getTitle(project)} <span aria-hidden="true">→</span>
                  </Link>
                )}
              </div>
            </section>
          );
        })}
        <nav className={styles.end} aria-label="Leave this page">
          <Link href="/#home">Back</Link>
          <Link href="/text/">Everything as plain text</Link>
        </nav>
      </main>
    </div>
  );
}
