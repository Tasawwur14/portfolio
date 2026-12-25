'use client';

import { Canvas } from '@react-three/fiber';
import type { Lean } from '@/components/stage/use-lean';
import type { FaceTracker } from '@/lib/face/face-tracker';
import { useRevival } from '@/lib/use-revival';
import { hasWebGL } from '@/lib/webgl';
import { Head } from './head';
import { Lens } from './lens';
import { LiquidPass } from './liquid';
import { LiveFace } from './live-face';

export interface PortraitProps {
  /** Shows the visitor's own face instead of the resting head. */
  live: boolean;
  tracker: FaceTracker | null;
  /** Where the resting head turns: towards the mouse, or the way the phone is turned. */
  lean: Lean;
  reducedMotion: boolean;
}

/** The figure at the centre of the hero. Decorative, so it is hidden from screen readers. */
export default function Portrait({ live, tracker, lean, reducedMotion }: PortraitProps) {
  const { key, onCreated } = useRevival();
  if (!hasWebGL()) return null;
  return (
    <Canvas
      key={key}
      aria-hidden="true"
      dpr={[1, 1.75]}
      flat
      gl={{ antialias: false, powerPreference: 'high-performance' }}
      eventSource={typeof document === 'undefined' ? undefined : document.body}
      eventPrefix="client"
      onCreated={(state) => {
        state.gl.setClearColor('#020202', 1);
        onCreated(state);
      }}
    >
      {live ? (
        <>
          <Lens key="live" distance={7} angle={38} />
          <LiveFace tracker={tracker} reducedMotion={reducedMotion} />
        </>
      ) : (
        <>
          <Lens key="rest" distance={5.5} angle={45} />
          <Head lean={lean} reducedMotion={reducedMotion} />
        </>
      )}
      <LiquidPass enabled={!reducedMotion} glow={live ? 0.1 : 0.45} threshold={live ? 0.2 : 0.5} dark={live ? 0 : 0.45} />
    </Canvas>
  );
}
