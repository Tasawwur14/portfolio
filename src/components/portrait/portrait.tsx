'use client';

import { Canvas } from '@react-three/fiber';
import type { FaceTracker } from '@/lib/face/face-tracker';
import { hasWebGL } from '@/lib/webgl';
import { Head } from './head';
import { LiquidPass } from './liquid';
import { LiveFace } from './live-face';

export interface PortraitProps {
  /** Shows the visitor's own face instead of the resting head. */
  live: boolean;
  tracker: FaceTracker | null;
  reducedMotion: boolean;
}

/** The figure at the centre of the hero. Decorative, so it is hidden from screen readers. */
export default function Portrait({ live, tracker, reducedMotion }: PortraitProps) {
  if (!hasWebGL()) return null;
  return (
    <Canvas
      aria-hidden="true"
      dpr={[1, 1.75]}
      camera={{ position: [0, 0, 7], fov: 38 }}
      gl={{ antialias: false, powerPreference: 'high-performance' }}
      eventSource={typeof document === 'undefined' ? undefined : document.body}
      eventPrefix="client"
      onCreated={({ gl }) => gl.setClearColor('#020202', 1)}
    >
      {live ? (
        <LiveFace tracker={tracker} reducedMotion={reducedMotion} />
      ) : (
        <Head reducedMotion={reducedMotion} />
      )}
      <LiquidPass enabled={!reducedMotion} glow={live ? 0.12 : 0.3} threshold={live ? 0.18 : 0.3} />
    </Canvas>
  );
}
