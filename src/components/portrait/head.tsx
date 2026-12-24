'use client';

import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useRef, useState } from 'react';
import { AdditiveBlending, MathUtils, type BufferGeometry, type Points, type ShaderMaterial } from 'three';
import { createHeadPoints } from './head-points';
import { headFragmentShader, headVertexShader } from './head-shader';

const REST_YAW = -Math.PI / 10;
const POINTER_YAW = 0.14;
const POINTER_TILT = Math.PI / 36;
/** Height of the point between chin and crown. */
const MIDDLE = 1.05;

const createUniforms = () => ({
  // Starts late enough for the ribbons to have taken shape, also when nothing moves.
  uTime: { value: 40 },
  uReveal: { value: 0 },
  uPointSize: { value: 2.25 },
  uPixelRatio: { value: 1 },
});

export function Head({ reducedMotion }: { reducedMotion: boolean }) {
  const viewport = useThree((state) => state.viewport);
  const compact = useThree((state) => state.size.width < 700);
  const [geometry, setGeometry] = useState<BufferGeometry | null>(null);
  const [uniforms] = useState(createUniforms);
  const points = useRef<Points>(null);
  const material = useRef<ShaderMaterial>(null);

  useEffect(() => {
    let cancelled = false;
    let created: BufferGeometry | null = null;
    createHeadPoints(compact ? 70_000 : 190_000)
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

  useFrame(({ pointer, gl }, delta) => {
    const values = material.current?.uniforms;
    const object = points.current;
    if (!values || !object) return;
    const step = Math.min(delta, 0.05);
    values.uPixelRatio!.value = gl.getPixelRatio();
    if (reducedMotion) {
      values.uReveal!.value = 1;
      object.rotation.set(0, REST_YAW, 0, 'ZYX');
      return;
    }
    values.uTime!.value += step;
    values.uReveal!.value = MathUtils.damp(values.uReveal!.value, 1, 1.6, step);
    object.rotation.y = MathUtils.damp(object.rotation.y, REST_YAW + pointer.x * POINTER_YAW, 4, step);
    object.rotation.z = MathUtils.damp(object.rotation.z, pointer.y * POINTER_TILT, 4, step);
  });

  if (!geometry) return null;
  const scale = Math.min(viewport.height * 0.225, viewport.width * 0.24);
  return (
    <points
      ref={points}
      geometry={geometry}
      position={[viewport.width * (compact ? -0.03 : -0.055), viewport.height * 0.035 - scale * MIDDLE, 0]}
      rotation={[0, REST_YAW, 0, 'ZYX']}
      scale={scale}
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
