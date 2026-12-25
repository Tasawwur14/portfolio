'use client';

import { useCallback, useEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import { Story } from '@/components/story/story';
import { getTitle } from '@/components/story/story-content';
import { entries } from '@/content/archive';
import { site } from '@/content/site';
import { Look } from '@/lib/look';
import { ScrollSteps } from '@/lib/scroll-steps';
import { Soundtrack } from '@/lib/soundtrack';
import { hasWebGL } from '@/lib/webgl';
import styles from './archive.module.css';
import { Cursor } from './cursor';
import { Grid } from './grid';
import { Guide } from './guide';
import { Panel } from './panel';
import { findPortal, Portals } from './portals';
import { Readout } from './readout';
import { places, Room } from './room';
import { TOUR_SECONDS } from './tour-shots';
import { useEdgeSlap } from './use-edge-slap';
import { useTilt } from './use-tilt';

const STEP_COOLDOWN_MS = 380;
/** Movement in pixels that turns a click into a drag. */
const DRAG_START = 8;
/** How far the view turns for each pixel the hand moves, in radians. A finger has less room than a mouse. */
const DRAG_ANGLE = { mouse: 0.0045, touch: 0.006 } as const;
const PREPARE_SOUND_MS = 1400;
const MUTE_KEY = 'archive-muted';
/** The hint shows while the mouse is this close to the bottom, in pixels, and a moment longer. */
const HINT_ZONE = 120;
const HINT_LINGER_MS = 600;
/** How complete a sculpture must be before a part of its text appears, and before its tour can start. */
const STAGES = [0.05, 0.28, 0.5, 0.72, 0.92] as const;
const READY = 0.55;

/** Not every browser can hold the mouse, and it may refuse. Dragging then ends at the edge of the screen. */
function holdPointer(element: HTMLElement) {
  const request: Promise<void> | undefined = element.requestPointerLock?.();
  request?.catch(() => undefined);
}

function Icon({ path }: { path: string }) {
  return (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={path} />
    </svg>
  );
}

/** Whether the mouse is, or just was, near the bottom of the screen. */
function useHint(): boolean {
  const [shown, setShown] = useState(false);
  useEffect(() => {
    let timer = 0;
    const move = (event: globalThis.PointerEvent) => {
      if (event.pointerType !== 'mouse') return;
      if (event.clientY >= window.innerHeight - HINT_ZONE) {
        window.clearTimeout(timer);
        timer = 0;
        setShown(true);
      } else if (!timer) {
        timer = window.setTimeout(() => setShown(false), HINT_LINGER_MS);
      }
    };
    window.addEventListener('pointermove', move);
    return () => {
      window.removeEventListener('pointermove', move);
      window.clearTimeout(timer);
    };
  }, []);
  return shown;
}

interface Drag {
  x: number;
  y: number;
  time: number;
  moved: number;
}

interface ArchiveProps {
  /** The sculpture to open with. */
  start: number;
  reducedMotion: boolean;
  onExit: () => void;
}

/** A dark space where each project, paper and chapter stands around the visitor as a sculpture of particles. */
export default function Archive({ start, reducedMotion, onExit }: ArchiveProps) {
  /** The sculpture in view, or the last one that was. */
  const [index, setIndex] = useState(start);
  /** The visitor looks into the space between sculptures. */
  const [adrift, setAdrift] = useState(false);
  /** The sculpture is complete enough for its tour. */
  const [ready, setReady] = useState(false);
  const [guide, setGuide] = useState(true);
  const [touring, setTouring] = useState(false);
  const [reading, setReading] = useState(false);
  const [muted, setMuted] = useState(() => window.localStorage.getItem(MUTE_KEY) === 'yes');
  const [soundtrack] = useState(() => new Soundtrack());
  const [look] = useState(() => new Look(places, start));
  const [scroll] = useState(() => new ScrollSteps());
  // iPhones can't show a page in fullscreen.
  const [canFill] = useState(() => 'requestFullscreen' in document.documentElement);
  const root = useRef<HTMLElement>(null);
  const steppedAt = useRef(0);
  const drag = useRef<Drag | null>(null);

  const entry = entries[index]!;
  const busy = guide || reading;
  // The tour is one long camera flight, so it is left out when it can't or shouldn't move.
  const canTour = !reducedMotion && hasWebGL();
  const hint = useHint() && !busy && !touring;
  const slap = useEdgeSlap(!reducedMotion && !busy);
  const motion = useTilt(look, busy || touring);

  const goTo = useCallback(
    (next: number) => {
      setTouring(false);
      look.face(next);
    },
    [look],
  );

  const step = useCallback(
    (direction: 1 | -1) => {
      const now = performance.now();
      if (now - steppedAt.current < STEP_COOLDOWN_MS) return;
      steppedAt.current = now;
      goTo((look.nearest + direction + entries.length) % entries.length);
    },
    [goTo, look],
  );

  const onSight = useCallback((seen: number | null) => {
    setAdrift(seen === null);
    if (seen !== null) setIndex(seen);
  }, []);

  // Everything on the page follows how complete the sculpture is.
  useEffect(() => {
    let frame = 0;
    let before = -1;
    const show = () => {
      frame = requestAnimationFrame(show);
      // Without 3D graphics there is no room to move the view on.
      if (!hasWebGL()) onSight(look.advance(1 / 60, true));
      const focus = Math.round(look.focus * 250) / 250;
      if (focus === before || !root.current) return;
      before = focus;
      root.current.style.setProperty('--focus', String(focus));
      root.current.dataset.stage = String(STAGES.filter((stage) => focus >= stage).length);
      setReady(focus > READY);
    };
    frame = requestAnimationFrame(show);
    return () => cancelAnimationFrame(frame);
  }, [look, onSight]);

  useEffect(() => {
    root.current?.focus({ preventScroll: true });
    // The guide has arrived by now and the visitor is reading it.
    const timer = window.setTimeout(() => soundtrack.prepare(), PREPARE_SOUND_MS);
    return () => {
      window.clearTimeout(timer);
      soundtrack.close();
    };
  }, [soundtrack]);

  useEffect(() => {
    if (guide) return;
    if (adrift) soundtrack.rest();
    else soundtrack.play(index);
  }, [soundtrack, index, adrift, guide]);

  useEffect(() => {
    soundtrack.setMuted(muted);
    window.localStorage.setItem(MUTE_KEY, muted ? 'yes' : 'no');
  }, [soundtrack, muted]);

  useEffect(() => {
    if (busy) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'ArrowRight' || event.key === 'ArrowDown') step(1);
      else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') step(-1);
      else if (event.key === 'Escape') {
        if (touring) setTouring(false);
        else onExit();
      } else return;
      event.preventDefault();
    };
    const onWheel = (event: WheelEvent) => {
      const direction = scroll.read(event.deltaY, event.timeStamp);
      if (direction !== 0 && !touring) step(direction);
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('wheel', onWheel, { passive: true });
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('wheel', onWheel);
    };
  }, [busy, touring, step, scroll, onExit]);

  // The browser may hold the mouse only after the hand has already let go.
  useEffect(() => {
    const onLock = () => {
      if (document.pointerLockElement && !drag.current) document.exitPointerLock();
    };
    document.addEventListener('pointerlockchange', onLock);
    return () => {
      document.removeEventListener('pointerlockchange', onLock);
      if (document.pointerLockElement) document.exitPointerLock();
    };
  }, []);

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { x: event.clientX, y: event.clientY, time: event.timeStamp, moved: 0 };
  };

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const current = drag.current;
    if (!current) return;
    const locked = document.pointerLockElement === event.currentTarget;
    const dx = locked ? event.movementX : event.clientX - current.x;
    const dy = locked ? event.movementY : event.clientY - current.y;
    const moved = current.moved + Math.abs(dx) + Math.abs(dy);
    drag.current = { x: event.clientX, y: event.clientY, time: event.timeStamp, moved };
    if (touring || moved < DRAG_START) return;
    if (current.moved < DRAG_START) {
      look.grab();
      // Holding the mouse lets a drag go on past the edge of the screen.
      if (event.pointerType === 'mouse') holdPointer(event.currentTarget);
    }
    const angle = event.pointerType === 'touch' ? DRAG_ANGLE.touch : DRAG_ANGLE.mouse;
    look.pull(dx * angle, -dy * angle, (event.timeStamp - current.time) / 1000);
  };

  const endDrag = () => {
    drag.current = null;
    if (document.pointerLockElement) document.exitPointerLock();
    look.release();
  };

  const onPointerUp = (event: PointerEvent<HTMLDivElement>) => {
    const clicked = drag.current !== null && drag.current.moved < DRAG_START;
    endDrag();
    if (!clicked || touring) return;
    const portal = findPortal(look, event.clientX, event.clientY);
    if (portal !== null && (portal !== index || adrift)) goTo(portal);
    else if (canTour && ready) setTouring(true);
  };

  const toggleFullscreen = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void document.documentElement.requestFullscreen?.().catch(() => undefined);
  };

  const closeGuide = () => {
    setGuide(false);
    // The first sculpture gathers only now, so the visitor sees it happen.
    look.wake();
  };

  return (
    <section
      ref={root}
      tabIndex={-1}
      className={styles.archive}
      data-touring={touring}
      data-plain={!hasWebGL()}
      data-fill={canFill}
      aria-label="Project archive"
      style={{ '--tour': `${TOUR_SECONDS}s` } as CSSProperties}
    >
      <div className={styles.canvas}>
        <Room
          index={index}
          look={look}
          touring={touring}
          onTourEnd={() => setTouring(false)}
          onSight={onSight}
          slap={slap}
          reducedMotion={reducedMotion}
        />
      </div>
      <div className={styles.rays} aria-hidden="true" />
      <Grid reducedMotion={reducedMotion} />
      <div
        className={styles.surface}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={endDrag}
      />
      <div className={styles.reticle} aria-hidden="true">
        <i />
        <i />
        <i />
        <i />
      </div>
      <div className={styles.around}>
        <Portals look={look} reducedMotion={reducedMotion} />
        <Readout look={look} index={index} adrift={adrift} reducedMotion={reducedMotion} />
      </div>

      <Panel key={entry.id} entry={entry} number={index + 1} reducedMotion={reducedMotion} onRead={() => setReading(true)} />

      <button type="button" className={styles.back} onClick={onExit}>
        <span aria-hidden="true">←</span> {site.name}
      </button>
      {motion.offered && (
        <button type="button" className={styles.motion} onClick={motion.toggle} aria-label="Look around by moving the phone" aria-pressed={motion.on}>
          <Icon path="M5.500 2.500h5v11h-5zM7.500 11.800h1M2.800 5.500a4 4 0 0 0 0 5M13.200 5.500a4 4 0 0 1 0 5" />
        </button>
      )}
      {canFill && (
        <button type="button" className={styles.fullscreen} onClick={toggleFullscreen} aria-label="Toggle fullscreen">
          <Icon path="M2 6V2h4M10 2h4v4M14 10v4h-4M6 14H2v-4" />
        </button>
      )}
      <button type="button" className={styles.sound} onClick={() => setMuted(!muted)} aria-label="Music" aria-pressed={!muted}>
        <span aria-hidden="true">
          <i />
          <i />
          <i />
          <i />
          <i />
        </span>
      </button>
      <p className={styles.notice} role="status" data-shown={motion.notice !== ''}>
        {motion.notice}
      </p>

      <p className={styles.hint} data-shown={hint} aria-hidden="true">
        <b>Drag</b> look around <i>·</i> <b>Scroll</b> next sculpture {canTour && <><i>·</i> <b>Click</b> tour</>}
      </p>
      <div className={styles.dock}>
        <button type="button" onClick={() => step(-1)} aria-label="Previous sculpture">
          <Icon path="M13.500 8H2.500M7 3.500 2.500 8 7 12.500" />
        </button>
        <span className={styles.dockLabel}>EXPLORE</span>
        <button type="button" onClick={() => step(1)} aria-label="Next sculpture">
          <Icon path="M2.500 8h11M9 3.500 13.500 8 9 12.500" />
        </button>
        <hr aria-hidden="true" />
        {canTour && (
          <button type="button" disabled={!ready || adrift} onClick={() => setTouring(true)}>
            <Icon path="M4.500 3v10L12 8 4.500 3Z" /> TOUR
          </button>
        )}
        <button type="button" onClick={() => setGuide(true)} aria-label="How to navigate">
          <Icon path="M8 1.500a6.500 6.500 0 1 0 .01 0M6.200 6.400a1.850 1.850 0 1 1 2.600 1.700c-.5.250-.8.600-.8 1.200M8 11.400v.2" />
        </button>
      </div>

      {touring && (
        <div className={styles.tour}>
          <p>CINEMATIC TOUR</p>
          <strong>{getTitle(entry)}</strong>
          <i aria-hidden="true" />
          <button type="button" onClick={() => setTouring(false)}>
            SKIP <span aria-hidden="true">×</span>
          </button>
        </div>
      )}
      <Cursor reducedMotion={reducedMotion} />
      {guide && (
        <Guide
          canTour={canTour}
          touch={motion.offered}
          onMove={
            motion.offered && !motion.on
              ? () => {
                  closeGuide();
                  void motion.toggle();
                }
              : undefined
          }
          onClose={closeGuide}
        />
      )}
      {reading && <Story entry={entry} onClose={() => setReading(false)} />}
    </section>
  );
}
