'use client';

import gsap from 'gsap';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Backdrop, EdgeLabels, Header } from '@/components/chrome/chrome';
import { Story } from '@/components/story/story';
import { entries } from '@/content/archive';
import { introText, navigationMethods } from '@/content/site';
import { useFaceTracker } from '@/lib/face/use-face-tracker';
import { useReducedMotion } from '@/lib/use-reduced-motion';
import { FaceControls } from './face-controls';
import { IntroText } from './intro-text';
import { FaceIcon, MethodCard, PointerIcon } from './method-card';
import styles from './stage.module.css';
import { Wordmark } from './wordmark';

const loadPortrait = () => import('@/components/portrait/portrait');
const Portrait = dynamic(loadPortrait, { ssr: false });
const Archive = dynamic(() => import('@/components/archive/archive'), { ssr: false });

const featured = entries.find((entry) => entry.id === 'messaging-engine');

type Phase = 'intro' | 'choice' | 'hero';
type Mode = 'classic' | 'camera';
type Panel = 'case-study' | 'archive';

export function Stage() {
  const [phase, setPhase] = useState<Phase>('intro');
  const [mode, setMode] = useState<Mode>('classic');
  const [panel, setPanel] = useState<Panel | null>(null);
  const [start, setStart] = useState(0);
  const reducedMotion = useReducedMotion();
  const inArchive = panel === 'archive';
  // The camera is off while the archive is open.
  const live = phase === 'hero' && mode === 'camera' && !inArchive;
  const { tracker, status, retry } = useFaceTracker(live);
  const shell = useRef<HTMLElement>(null);
  const choice = useRef<HTMLDivElement>(null);

  const showChoice = useCallback(() => setPhase((current) => (current === 'intro' ? 'choice' : current)), []);

  // Addresses such as /#archive skip the intro and open that part directly.
  useEffect(() => {
    const [target, id] = window.location.hash.slice(1).split('/');
    if (target !== 'home' && target !== 'archive' && target !== 'case-study') return;
    const frame = requestAnimationFrame(() => {
      setPhase('hero');
      // An address such as /#archive/pulsetest starts at that sculpture.
      setStart(Math.max(0, entries.findIndex((entry) => entry.id === id)));
      setPanel(target === 'home' ? null : target);
    });
    return () => cancelAnimationFrame(frame);
  }, []);

  const open = (next: Panel) => {
    setPhase('hero');
    setStart(0);
    setPanel(next);
  };
  const closePanel = useCallback(() => setPanel(null), []);

  // Any key or click moves past the intro. The 3D code downloads while the text types.
  useEffect(() => {
    if (phase !== 'intro') return;
    void loadPortrait();
    window.addEventListener('pointerdown', showChoice);
    window.addEventListener('keydown', showChoice);
    return () => {
      window.removeEventListener('pointerdown', showChoice);
      window.removeEventListener('keydown', showChoice);
    };
  }, [phase, showChoice]);

  useEffect(() => {
    if (phase !== 'choice' || !choice.current) return;
    const cards = choice.current.querySelectorAll('[data-method]');
    if (reducedMotion) return;
    const tween = gsap.from(cards, {
      y: 24,
      opacity: 0,
      filter: 'blur(8px)',
      duration: 0.85,
      stagger: 0.1,
      ease: 'power3.out',
      clearProps: 'all',
    });
    return () => {
      tween.revert();
    };
  }, [phase, reducedMotion]);

  // The wordmark and side labels lean with the pointer.
  useEffect(() => {
    const element = shell.current;
    if (!element || reducedMotion) return;
    const position = { x: 0, y: 0 };
    const apply = () => {
      element.style.setProperty('--pointer-x', position.x.toFixed(4));
      element.style.setProperty('--pointer-y', position.y.toFixed(4));
    };
    const move = (event: PointerEvent) => {
      gsap.to(position, {
        x: (event.clientX / window.innerWidth) * 2 - 1,
        y: (event.clientY / window.innerHeight) * 2 - 1,
        duration: 0.9,
        ease: 'power3.out',
        overwrite: true,
        onUpdate: apply,
      });
    };
    window.addEventListener('pointermove', move);
    return () => {
      window.removeEventListener('pointermove', move);
      gsap.killTweensOf(position);
    };
  }, [reducedMotion]);

  const choose = (next: Mode) => {
    setMode(next);
    setPhase('hero');
  };

  return (
    <main ref={shell} className={styles.shell} data-phase={phase} data-mode={mode} data-panel={panel ?? undefined}>
      {phase === 'hero' && !inArchive && (
        <div className={styles.portrait}>
          <Portrait live={live} tracker={tracker} reducedMotion={reducedMotion} />
          {mode === 'classic' && !reducedMotion && (
            <p className={styles.gathering} aria-hidden="true">
              Gathering particles…
            </p>
          )}
        </div>
      )}
      {live && (
        <FaceControls
          tracker={tracker}
          status={status}
          paused={panel !== null}
          left={{ label: 'Case study', action: 'open the case study', onSelect: () => open('case-study') }}
          right={{ label: 'Explore projects', action: 'explore the projects', onSelect: () => open('archive') }}
          onRetry={retry}
          onClassic={() => setMode('classic')}
        />
      )}
      <Backdrop bright={phase === 'choice'} />
      <Header
        tools={
          phase === 'hero' && (
            <button
              type="button"
              className={styles.switch}
              onClick={() => setMode(mode === 'classic' ? 'camera' : 'classic')}
            >
              Switch to {mode === 'classic' ? 'facial' : 'classic'} navigation
            </button>
          )
        }
      >
        {!live && (
          <button type="button" onClick={() => open('case-study')}>
            Case study
          </button>
        )}
        <Link href="/technology/">Technology</Link>
        {!live && (
          <button type="button" onClick={() => open('archive')}>
            Explore projects
          </button>
        )}
      </Header>
      <EdgeLabels overFace={live} />
      <Wordmark />
      <div className={styles.dots} aria-hidden="true" />
      <div className={styles.veil} aria-hidden="true" />
      {phase === 'intro' && <IntroText text={introText} reducedMotion={reducedMotion} onDone={showChoice} />}
      {phase === 'choice' && (
        <div ref={choice} className={styles.choice} role="group" aria-label="Choose how to navigate">
          <MethodCard
            {...navigationMethods.camera}
            icon={<FaceIcon />}
            reducedMotion={reducedMotion}
            onSelect={() => choose('camera')}
          />
          <MethodCard
            {...navigationMethods.classic}
            icon={<PointerIcon />}
            reducedMotion={reducedMotion}
            onSelect={() => choose('classic')}
          />
        </div>
      )}
      {panel === 'case-study' && featured && <Story entry={featured} onClose={closePanel} />}
      {inArchive && <Archive start={start} reducedMotion={reducedMotion} onExit={closePanel} />}
    </main>
  );
}
