'use client';

import type { RootState } from '@react-three/fiber';
import { useCallback, useState } from 'react';

const ATTEMPTS = 4;
const PAUSE_MS = 400;

/**
 * A device can shut down a 3D scene, for example when memory runs low or a phone switches apps. This
 * builds the scene again instead of leaving a blank picture. Spread the result on a Canvas.
 */
export function useRevival() {
  const [life, setLife] = useState(0);
  const onCreated = useCallback(
    ({ gl }: RootState) => {
      const canvas = gl.domElement;
      canvas.addEventListener('webglcontextlost', () => {
        window.setTimeout(() => {
          // A scene that was closed on purpose has left the page by now.
          if (canvas.isConnected && life < ATTEMPTS) setLife(life + 1);
        }, PAUSE_MS);
      });
    },
    [life],
  );
  return { key: life, onCreated };
}
