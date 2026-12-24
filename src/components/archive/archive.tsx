'use client';

import { useCallback, useEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import { Story } from '@/components/story/story';
import { getTitle } from '@/components/story/story-content';
import { entries } from '@/content/archive';
import { site } from '@/content/site';
import { Look } from '@/lib/look';
import { Soundtrack } from '@/lib/soundtrack';
import { hasWebGL } from '@/lib/webgl';
import styles from './archive.module.css';
import { Cursor } from './cursor';
import { Guide } from './guide';
import { Portals } from './portals';
import { Readout } from './readout';
import { places, Room, TOUR_SECONDS } from './room';
import { SculpturePicture } from './sculpture-picture';

const STEP_COOLDOWN_MS = 480;
const WHEEL_THRESHOLD = 30;
/** Movement in pixels that turns a click into a drag. */
const DRAG_START = 6;
/** How far the view turns for each pixel the hand moves, in radians. */
const DRAG_ANGLE = 0.004;
const PREPARE_SOUND_MS = 1400;
const MUTE_KEY = 'archive-muted';
/** Room for the dash after a title's first line, counted in letters. */
const DASH_LETTERS = 1.8;

const pad = (value: number) => String(value).padStart(2, '0');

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
  const [index, setIndex] = useState(start);
  /** The visitor looks into the space between sculptures. */
  const [adrift, setAdrift] = useState(false);
  const [guide, setGuide] = useState(true);
  /** The first sculpture gathers once the guide has been closed. */
  const [started, setStarted] = useState(false);
  const [touring, setTouring] = useState(false);
  const [reading, setReading] = useState(false);
  const [muted, setMuted] = useState(() => window.localStorage.getItem(MUTE_KEY) === 'yes');
  const [soundtrack] = useState(() => new Soundtrack());
  const [look] = useState(() => new Look(places, start));
  const root = useRef<HTMLElement>(null);
  const formed = useRef(0);
  const steppedAt = useRef(0);
  const drag = useRef<Drag | null>(null);

  const entry = entries[index]!;
  const busy = guide || reading;
  // The tour is one long camera flight, so it is left out when it can't or shouldn't move.
  const canTour = !reducedMotion && hasWebGL();

  const goTo = useCallback(
    (next: number) => {
      setTouring(false);
      setAdrift(false);
      setIndex(next);
      look.face(next);
    },
    [look],
  );

  const step = useCallback(
    (direction: 1 | -1) => {
      const now = performance.now();
      if (now - steppedAt.current < STEP_COOLDOWN_MS) return;
      steppedAt.current = now;
      goTo((index + direction + entries.length) % entries.length);
    },
    [goTo, index],
  );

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
    if (!guide) soundtrack.play(index);
  }, [soundtrack, index, guide]);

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
    let travelled = 0;
    const onWheel = (event: WheelEvent) => {
      travelled += event.deltaY;
      if (Math.abs(travelled) < WHEEL_THRESHOLD) return;
      step(travelled > 0 ? 1 : -1);
      travelled = 0;
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('wheel', onWheel, { passive: true });
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('wheel', onWheel);
    };
  }, [busy, touring, step, onExit]);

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

  const onSight = useCallback((seen: number | null) => {
    setAdrift(seen === null);
    if (seen !== null) setIndex(seen);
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
    look.pull(dx * DRAG_ANGLE, -dy * DRAG_ANGLE, (event.timeStamp - current.time) / 1000);
  };

  const endDrag = () => {
    drag.current = null;
    if (document.pointerLockElement) document.exitPointerLock();
    look.release();
  };

  const onPointerUp = () => {
    const clicked = drag.current !== null && drag.current.moved < DRAG_START;
    endDrag();
    if (clicked && canTour && !touring && !adrift) setTouring(true);
  };

  const toggleFullscreen = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void document.documentElement.requestFullscreen?.().catch(() => undefined);
  };

  return (
    <section
      ref={root}
      tabIndex={-1}
      className={styles.archive}
      data-touring={touring}
      data-plain={!hasWebGL()}
      aria-label="Project archive"
      style={{ '--tour': `${TOUR_SECONDS}s` } as CSSProperties}
    >
      <div className={styles.canvas}>
        <Room
          index={index}
          look={look}
          empty={!started || adrift}
          touring={touring}
          onTourEnd={() => setTouring(false)}
          onSight={onSight}
          onFrame={(value) => {
            formed.current = value;
          }}
          reducedMotion={reducedMotion}
        />
      </div>
      {started && !adrift && <div key={`rays-${index}`} className={styles.rays} aria-hidden="true" />}
      <div className={styles.grid} aria-hidden="true" />
      <div
        className={styles.surface}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={endDrag}
      />
      <div key={index} className={styles.reticle} aria-hidden="true">
        <i />
        <i />
        <i />
        <i />
      </div>
      <div className={styles.around}>
        <Portals look={look} index={adrift ? null : index} formed={formed} onEnter={goTo} />
        <Readout look={look} index={index} adrift={adrift} formed={formed} reducedMotion={reducedMotion} />
      </div>

      <div key={`${entry.id}-${started}`} className={styles.panel} data-waiting={!started} data-adrift={adrift}>
        <SculpturePicture id={entry.id} className={styles.picture} />
        <p className={styles.code}>
          {pad(index + 1)} · {entry.date}
        </p>
        <h2
          className={styles.title}
          style={{ '--letters': Math.max(entry.title[0].length + DASH_LETTERS, entry.title[1].length) } as CSSProperties}
          aria-live="polite"
        >
          <span>{entry.title[0]}</span> <span>{entry.title[1]}</span>
        </h2>
        <ul className={styles.tags} aria-label="Topics">
          {entry.tags.map((tag) => (
            <li key={tag}>{tag}</li>
          ))}
        </ul>
        <div className={styles.summary}>
          <div aria-hidden="true">
            <span>In short</span>
            <span>
              {pad(index + 1)} / {pad(entries.length)}
            </span>
          </div>
          <p>{entry.summary}</p>
          <button type="button" onClick={() => setReading(true)}>
            {entry.id === 'contact' ? 'Contact details' : 'Read more'} <span aria-hidden="true">→</span>
          </button>
        </div>
      </div>

      <button type="button" className={styles.back} onClick={onExit}>
        <span aria-hidden="true">←</span> {site.name}
      </button>
      <button type="button" className={styles.fullscreen} onClick={toggleFullscreen} aria-label="Toggle fullscreen">
        <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" aria-hidden="true">
          <path d="M2 6V2h4M10 2h4v4M14 10v4h-4M6 14H2v-4" />
        </svg>
      </button>
      <button type="button" className={styles.sound} onClick={() => setMuted(!muted)} aria-label="Music" aria-pressed={!muted}>
        <span aria-hidden="true">
          <i />
          <i />
          <i />
          <i />
          <i />
        </span>
      </button>

      <div className={styles.dock}>
        <p className={styles.hint} aria-hidden="true">
          <b>Drag</b> look around <i>·</i> <b>Scroll</b> next sculpture {canTour && <><i>·</i> <b>Click</b> tour</>}
        </p>
        <button type="button" onClick={() => step(-1)} aria-label="Previous sculpture">
          <Icon path="M13.500 8H2.500M7 3.500 2.500 8 7 12.500" />
        </button>
        <span className={styles.dockLabel}>EXPLORE</span>
        <button type="button" onClick={() => step(1)} aria-label="Next sculpture">
          <Icon path="M2.500 8h11M9 3.500 13.500 8 9 12.500" />
        </button>
        <hr aria-hidden="true" />
        {canTour && (
          <button type="button" disabled={adrift} onClick={() => setTouring(true)}>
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
      <Cursor />
      {guide && (
        <Guide
          canTour={canTour}
          onClose={() => {
            setGuide(false);
            setStarted(true);
          }}
        />
      )}
      {reading && <Story entry={entry} onClose={() => setReading(false)} />}
    </section>
  );
}
