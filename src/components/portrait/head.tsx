'use client';

import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useRef, useState } from 'react';
import { AdditiveBlending, MathUtils, type BufferGeometry, type Points, type ShaderMaterial } from 'three';
import type { Lean } from '@/components/stage/use-lean';
import { createHeadPoints, HEAD_HEIGHT } from './head-points';
import { headFragmentShader, headVertexShader } from './head-shader';

const REST_YAW = -Math.PI / 10;
const POINTER_YAW = 0.14;
const POINTER_TILT = Math.PI / 36;
/** The lean arrives softened already, so the head only smooths it a little more. */
const FOLLOW = 9;

const createUniforms = () => ({
  uTime: { value: 0 },
  uMotion: { value: 1 },
  uReveal: { value: 0 },
  uPointSize: { value: 1.65 },
  uPixelRatio: { value: 1 },
});

export function Head({ lean, reducedMotion }: { lean: Lean; reducedMotion: boolean }) {
  const viewport = useThree((state) => state.viewport);
  const compact = useThree((state) => state.size.width < 700);
  const [geometry, setGeometry] = useState<BufferGeometry | null>(null);
  const [uniforms] = useState(createUniforms);
  const points = useRef<Points>(null);
  const material = useRef<ShaderMaterial>(null);

  useEffect(() => {
    let cancelled = false;
    let created: BufferGeometry | null = null;
    createHeadPoints(compact ? 58_500 : 175_500)
      .then((result) => {
        if (cancelled) return result.dispose();
        created = result;
        setGeometry(result);
      })
      .catch((error: unknown) => console.error('The particle head could not load', error));
    return () => {
      cancelled = true;
      created?.dispose();
    };
  }, [compact]);

  useFrame(({ gl }, delta) => {
    const values = material.current?.uniforms;
    const object = points.current;
    if (!values || !object) return;
    const step = Math.min(delta, 0.05);
    values.uPixelRatio!.value = gl.getPixelRatio();
    values.uMotion!.value = reducedMotion ? 0 : 1;
    if (reducedMotion) {
      values.uReveal!.value = 1;
      object.rotation.set(0, REST_YAW, 0, 'ZYX');
      return;
    }
    values.uTime!.value += step;
    values.uReveal!.value = MathUtils.damp(values.uReveal!.value, 1, 1.6, step);
    object.rotation.y = MathUtils.damp(object.rotation.y, REST_YAW + lean.x * POINTER_YAW, FOLLOW, step);
    object.rotation.z = MathUtils.damp(object.rotation.z, -lean.y * POINTER_TILT, FOLLOW, step);
  });

  if (!geometry) return null;
  return (
    <points
      ref={points}
      geometry={geometry}
      position={[viewport.width * (compact ? -0.2 : -0.115), viewport.height * 0.035, 0]}
      rotation={[0, REST_YAW, 0, 'ZYX']}
      scale={Math.min((viewport.height * 0.78) / HEAD_HEIGHT, (viewport.width * (compact ? 0.68 : 0.58)) / 2.6)}
      frustumCulled={false}
    >
      <shaderMaterial
        ref={material}
        uniforms={uniforms}
        vertexShader={headVertexShader}
        fragmentShader={headFragmentShader}
        transparent
        depthTest={false}
        depthWrite={false}
        blending={AdditiveBlending}
      />
    </points>
  );
}
