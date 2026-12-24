'use client';

import gsap from 'gsap';
import { useEffect, useRef, type PointerEvent, type ReactNode } from 'react';
import styles from './method-card.module.css';

interface MethodCardProps {
  index: string;
  title: readonly string[];
  note: string;
  icon: ReactNode;
  reducedMotion: boolean;
  onSelect: () => void;
}

const TILT = { x: 16, y: 20, lift: 16 } as const;

/** A glass card that leans towards the pointer and carries a light under it. */
export function MethodCard({ index, title, note, icon, reducedMotion, onSelect }: MethodCardProps) {
  const card = useRef<HTMLButtonElement>(null);
  const tilt = useRef<{ x: gsap.QuickToFunc; y: gsap.QuickToFunc; lift: gsap.QuickToFunc } | null>(null);

  useEffect(() => {
    const element = card.current;
    if (!element || reducedMotion) return;
    const options = { duration: 0.65, ease: 'power3.out' };
    tilt.current = {
      x: gsap.quickTo(element, 'rotationX', options),
      y: gsap.quickTo(element, 'rotationY', options),
      lift: gsap.quickTo(element, 'z', options),
    };
    return () => {
      tilt.current = null;
      gsap.killTweensOf(element);
      gsap.set(element, { clearProps: 'transform' });
    };
  }, [reducedMotion]);

  const follow = (event: PointerEvent<HTMLButtonElement>) => {
    const frame = event.currentTarget.parentElement?.getBoundingClientRect();
    if (!frame || event.pointerType === 'touch') return;
    const x = gsap.utils.clamp(0, 1, (event.clientX - frame.left) / frame.width);
    const y = gsap.utils.clamp(0, 1, (event.clientY - frame.top) / frame.height);
    event.currentTarget.style.setProperty('--light-x', `${x * 100}%`);
    event.currentTarget.style.setProperty('--light-y', `${y * 100}%`);
    tilt.current?.x((0.5 - y) * TILT.x);
    tilt.current?.y((x - 0.5) * TILT.y);
    tilt.current?.lift(TILT.lift);
  };

  const settle = () => {
    tilt.current?.x(0);
    tilt.current?.y(0);
    tilt.current?.lift(0);
  };

  return (
    <div className={styles.frame} data-method="">
      <button
        ref={card}
        type="button"
        className={styles.card}
        onClick={onSelect}
        onPointerMove={follow}
        onPointerLeave={settle}
        onPointerCancel={settle}
        onBlur={settle}
      >
        <span className={styles.index} aria-hidden="true">
          {index}
          <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1">
            <path d="M2 14 14 2M7 2h7v7" />
          </svg>
        </span>
        <span className={styles.body}>
          <span className={styles.title}>
            {title.map((line) => (
              <span key={line}>{line} </span>
            ))}
          </span>
          {icon}
        </span>
        <span className={styles.note}>{note}</span>
      </button>
    </div>
  );
}

const iconProps = {
  viewBox: '0 0 48 48',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.25,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  'aria-hidden': true,
} as const;

export function FaceIcon() {
  return (
    <svg {...iconProps}>
      <path d="M10 17v-7h7M31 10h7v7M38 31v7h-7M17 38h-7v-7M4 24h7M37 24h7" />
      <path d="M24 14c5 0 8 3.600 8 9 0 6.500-3.600 11-8 11s-8-4.500-8-11c0-5.400 3-9 8-9Z" />
      <path d="M20.500 23v.1M27.500 23v.1M21 28.500c1.800 1.300 4.200 1.300 6 0" />
    </svg>
  );
}

export function PointerIcon() {
  return (
    <svg {...iconProps}>
      <path d="m19 17 5.500 22 4.800-8.600L39 28.500 19 17Z" />
      <path d="m30 31 6 7.500M18 10V5M11.500 13 8 9.500M10 20H5M25 12.500 28 9" />
    </svg>
  );
}
