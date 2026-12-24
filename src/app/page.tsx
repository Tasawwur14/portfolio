import { Stage } from '@/components/stage/stage';
import { site } from '@/content/site';
import styles from './page.module.css';

export default function HomePage() {
  return (
    <>
      <a href="/text/" className={styles.skip}>
        Read everything as plain text
      </a>
      <Stage />
      <noscript>
        <div className={styles.fallback}>
          <p>
            {site.name}, {site.role}
          </p>
          <p>The 3D experience needs JavaScript. Everything in it is also on one simple page.</p>
          <a href="/text/">Read the plain text version</a>
        </div>
      </noscript>
    </>
  );
}
