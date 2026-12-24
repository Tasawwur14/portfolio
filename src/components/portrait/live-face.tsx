'use client';

import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useRef, useState } from 'react';
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  MathUtils,
  type Points,
  type ShaderMaterial,
} from 'three';
import type { FaceTracker } from '@/lib/face/face-tracker';
import { FaceMaps } from './face-maps';
import { liveFragmentShader, liveVertexShader } from './live-shader';

const PLANE = { width: 3, height: 4 } as const;
/** The part of the picture that can hold the face. Particles elsewhere would never be seen. */
const USED = { left: 0.08, right: 0.92, top: 0.06, bottom: 0.94 } as const;

function createParticles(count: number): BufferGeometry {
  const position = new Float32Array(count * 3);
  const uv = new Float32Array(count * 2);
  const seed = new Float32Array(count * 4);
  for (let index = 0; index < count; index += 1) {
    // Two irrational steps cover the plane evenly without a visible grid.
    const u = MathUtils.lerp(USED.left, USED.right, (0.5 + index * 0.7548776662466927) % 1);
    const v = MathUtils.lerp(USED.top, USED.bottom, (0.5 + index * 0.5698402909980532) % 1);
    position.set([(u - 0.5) * PLANE.width, (0.5 - v) * PLANE.height, 0], index * 3);
    uv.set([u, v], index * 2);
    seed.set([Math.random(), Math.random(), Math.random(), Math.random()], index * 4);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(position, 3));
  geometry.setAttribute('uv', new BufferAttribute(uv, 2));
  geometry.setAttribute('aSeed', new BufferAttribute(seed, 4));
  return geometry;
}

function createResources(compact: boolean) {
  const maps = new FaceMaps();
  return {
    geometry: createParticles(compact ? 40_000 : 88_000),
    maps,
    uniforms: {
      uSurface: { value: maps.surface },
      uFeatures: { value: maps.features },
      uTime: { value: 0 },
      uMotion: { value: 1 },
      uPresence: { value: 0 },
      uPointSize: { value: compact ? 1.9 : 3.1 },
      uPixelRatio: { value: 1 },
    },
  };
}

interface LiveFaceProps {
  tracker: FaceTracker | null;
  reducedMotion: boolean;
}

/** The visitor's own face, rebuilt from particles as they move. */
export function LiveFace({ tracker, reducedMotion }: LiveFaceProps) {
  const viewport = useThree((state) => state.viewport);
  const compact = useThree((state) => state.size.width < 700);
  const [resources] = useState(() => createResources(compact));
  const points = useRef<Points>(null);
  const material = useRef<ShaderMaterial>(null);

  useEffect(
    () => () => {
      resources.geometry.dispose();
      resources.maps.dispose();
    },
    [resources],
  );

  useFrame(({ pointer, gl }, delta) => {
    const values = material.current?.uniforms;
    const object = points.current;
    if (!values || !object) return;
    const step = Math.min(delta, 0.05);
    const frame = tracker?.frame;
    if (tracker && frame) resources.maps.update(gl, frame, tracker.version, step);
    const present = tracker?.status === 'tracking' ? 1 : 0;
    values.uPresence!.value = reducedMotion ? present : MathUtils.damp(values.uPresence!.value, present, present ? 2.2 : 1.1, step);
    values.uPixelRatio!.value = gl.getPixelRatio();
    values.uMotion!.value = reducedMotion ? 0 : 1;
    if (!reducedMotion) values.uTime!.value += step;
    const yaw = present ? (frame?.yaw ?? 0) * 0.45 : 0;
    object.rotation.y = MathUtils.damp(object.rotation.y, yaw + (reducedMotion ? 0 : pointer.x * 0.12), 5, step);
  });

  return (
    <points
      ref={points}
      geometry={resources.geometry}
      position={[0, viewport.height * (compact ? 0.06 : -0.02), 0]}
      scale={Math.min((viewport.height * 1.08) / PLANE.height, (viewport.width * 1.12) / PLANE.width)}
      frustumCulled={false}
    >
      <shaderMaterial
        ref={material}
        uniforms={resources.uniforms}
        vertexShader={liveVertexShader}
        fragmentShader={liveFragmentShader}
        transparent
        depthTest={false}
        depthWrite={false}
        blending={AdditiveBlending}
      />
    </points>
  );
}
