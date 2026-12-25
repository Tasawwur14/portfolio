'use client';

import { useThree } from '@react-three/fiber';
import { useLayoutEffect, useState } from 'react';
import { PerspectiveCamera } from 'three';

interface LensProps {
  distance: number;
  /** Vertical field of view in degrees. */
  angle: number;
}

function createCamera({ distance, angle }: LensProps, aspect: number) {
  const camera = new PerspectiveCamera(angle, aspect, 0.1, 30);
  camera.position.z = distance;
  return camera;
}

/** Looks at the scene from the front. Give it a key when its values change. */
export function Lens(props: LensProps) {
  const set = useThree((state) => state.set);
  const aspect = useThree((state) => state.size.width / state.size.height);
  const [camera] = useState(() => createCamera(props, aspect));

  useLayoutEffect(() => {
    set({ camera });
  }, [set, camera]);

  return null;
}
