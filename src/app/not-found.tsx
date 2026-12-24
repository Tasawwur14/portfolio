import type { Metadata } from 'next';
import Link from 'next/link';
import { Backdrop, EdgeLabels, Header } from '@/components/chrome/chrome';
import styles from './not-found.module.css';

export const metadata: Metadata = { title: 'Page not found' };

export default function NotFound() {
  return (
    <main className={styles.page}>
      <Backdrop />
      <Header>
        <Link href="/technology/">Technology</Link>
        <Link href="/#archive">Explore projects</Link>
      </Header>
      <EdgeLabels />
      <div className={styles.message}>
        <h1>Nothing here</h1>
        <p>This address doesn’t lead anywhere. The projects are all in one place.</p>
        <Link href="/#archive">Explore projects</Link>
      </div>
    </main>
  );
}
