import Link from 'next/link';
import type { ReactNode } from 'react';
import { edgeLabels, site } from '@/content/site';
import styles from './chrome.module.css';

/** Line grid and slow haze behind every screen. */
export function Backdrop({ bright = false }: { bright?: boolean }) {
  return (
    <div className={styles.backdrop} aria-hidden="true">
      <div className={styles.grid} data-bright={bright} />
      <div className={styles.haze} />
    </div>
  );
}

export function Monogram() {
  return (
    <svg className={styles.monogram} viewBox="0 0 74 42" fill="none" stroke="currentColor" strokeWidth="4" aria-hidden="true">
      <path d="M0 3h32M16 3v38M44 1v40M70 2 46 23M53 17l19 23" />
    </svg>
  );
}

interface HeaderProps {
  /** Sits beside the logo. */
  tools?: ReactNode;
  children: ReactNode;
}

export function Header({ tools, children }: HeaderProps) {
  return (
    <header className={styles.header}>
      <div className={styles.brand}>
        <Link href="/#home" aria-label={`${site.name}, home`}>
          <Monogram />
        </Link>
        {tools}
      </div>
      <nav className={styles.nav} aria-label="Main">
        {children}
      </nav>
    </header>
  );
}

/** `overFace` hides the labels on phones, where the camera portrait fills the width behind them. */
export function EdgeLabels({ overFace = false }: { overFace?: boolean }) {
  return (
    <>
      {(['left', 'right'] as const).map((side) => (
        <div key={side} className={styles.edge} data-side={side} data-over-face={overFace} aria-hidden="true">
          {edgeLabels.map((group) => (
            <div key={group.join()}>
              {group.map((line) => (
                <span key={line}>{line}</span>
              ))}
            </div>
          ))}
        </div>
      ))}
    </>
  );
}
