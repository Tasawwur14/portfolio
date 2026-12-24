'use client';

import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useEffect, useRef, useState } from 'react';
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Euler,
  MathUtils,
  PerspectiveCamera,
  Quaternion,
  Vector3,
  type Group,
  type ShaderMaterial,
} from 'three';
import { LiquidPass } from '@/components/portrait/liquid';
import { entries, type SculptureId } from '@/content/archive';
import { FIELD_OF_VIEW, placeAround, type Direction, type Look } from '@/lib/look';
import { getCloud } from '@/lib/sculptures';
import { hasWebGL } from '@/lib/webgl';
import {
  dustFragmentShader,
  dustVertexShader,
  fogFragmentShader,
  fogVertexShader,
  sculptureFragmentShader,
  sculptureVertexShader,
} from './room-shaders';

export const TOUR_SECONDS = 14;
export const places = placeAround(entries.length);

const GATHER_SECONDS = 1.9;
const SCATTER_SECONDS = 0.8;
/** The last part of gathering is slow. A sculpture that is left behind skips it and bursts at once. */
const LETS_GO_AT = 0.72;
const DISTANCE = 8.4;
/** Neighbours are prepared once the visitor has arrived, so building them never disturbs the turn. */
const PREPARE_AFTER_MS = 1300;

interface RoomProps {
  index: number;
  look: Look;
  /** Only dust is shown until the visitor has closed the guide, and while they look between sculptures. */
  empty: boolean;
  touring: boolean;
  onTourEnd: () => void;
  /** Called on every frame with the sculpture in view, or null between them. */
  onSight: (index: number | null) => void;
  /** Called on every frame with how complete the current sculpture is, from 0 to 1. */
  onFrame: (formed: number) => void;
  reducedMotion: boolean;
}

function createSeeds(count: number) {
  const seeds = new Float32Array(count * 4);
  for (let index = 0; index < seeds.length; index += 1) seeds[index] = Math.random();
  return new BufferAttribute(seeds, 4);
}

/** Dust on all sides of the visitor. */
function createDust(count: number) {
  const position = new Float32Array(count * 3);
  const speck = new Vector3();
  for (let index = 0; index < count; index += 1) {
    speck.randomDirection().multiplyScalar(2 + Math.random() ** 0.7 * 13).toArray(position, index * 3);
  }
  const dust = new BufferGeometry();
  dust.setAttribute('position', new BufferAttribute(position, 3));
  dust.setAttribute('aSeed', createSeeds(count));
  return dust;
}

const turnTowards = ({ yaw, pitch }: Direction) => new Quaternion().setFromEuler(new Euler(pitch, -yaw, 0, 'YXZ'));

interface FigureProps {
  id: SculptureId;
  place: Direction;
  count: number;
  compact: boolean;
  /** The visitor is looking at this one. */
  active: boolean;
  /** It is close enough to be needed soon. */
  near: boolean;
  still: boolean;
  onFormed: (formed: number) => void;
  reducedMotion: boolean;
}

const createFigureUniforms = () => ({
  uTime: { value: 0 },
  uForm: { value: 0 },
  uMotion: { value: 1 },
  uPointSize: { value: 2.1 },
  uPixelRatio: { value: 1 },
});

/** One sculpture. It gathers out of dust when the visitor turns to it and bursts when they leave. */
function Figure({ id, place, count, compact, active, near, still, onFormed, reducedMotion }: FigureProps) {
  const [cloud, setCloud] = useState<BufferGeometry | null>(null);
  const [uniforms] = useState(createFigureUniforms);
  const [stand] = useState(() => {
    const rotation = turnTowards(place);
    return { rotation, position: new Vector3(0, 0, -DISTANCE).applyQuaternion(rotation) };
  });
  const group = useRef<Group>(null);
  const material = useRef<ShaderMaterial>(null);
  const form = useRef(0);
  const sway = useRef(0);
  const wanted = active || near;

  useEffect(() => {
    if (!wanted || cloud) return;
    let cancelled = false;
    const build = () =>
      getCloud(id, count)
        .then(({ position, normal }) => {
          if (cancelled) return;
          const geometry = new BufferGeometry();
          geometry.setAttribute('position', new BufferAttribute(position, 3));
          geometry.setAttribute('normal', new BufferAttribute(normal, 3));
          geometry.setAttribute('aSeed', createSeeds(count));
          setCloud(geometry);
        })
        .catch((error: unknown) => console.error('A sculpture could not be built', error));
    const timer = window.setTimeout(() => void build(), active ? 0 : PREPARE_AFTER_MS);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [wanted, active, cloud, id, count]);

  useEffect(() => () => cloud?.dispose(), [cloud]);

  useFrame(({ gl }, delta) => {
    const step = Math.min(delta, 0.05);
    if (!cloud) {
      if (active) onFormed(0);
      return;
    }
    if (reducedMotion) form.current = Number(active);
    else if (active) form.current = Math.min(1, form.current + step / GATHER_SECONDS);
    else form.current = Math.max(0, Math.min(form.current, LETS_GO_AT) - step / SCATTER_SECONDS);
    if (active) onFormed(form.current);
    const values = material.current?.uniforms;
    if (!group.current || !values) return;
    group.current.visible = form.current > 0;
    if (!group.current.visible) return;
    values.uForm!.value = form.current;
    values.uPixelRatio!.value = gl.getPixelRatio();
    values.uMotion!.value = reducedMotion ? 0 : 1;
    if (reducedMotion) return;
    values.uTime!.value += step;
    if (!still) sway.current += step * 0.22;
    group.current.rotation.y = Math.sin(sway.current) * 0.42;
  });

  if (!cloud) return null;
  return (
    <group position={stand.position} quaternion={stand.rotation}>
      <group ref={group} scale={compact ? 0.52 : 0.92}>
        <points geometry={cloud} frustumCulled={false}>
          <shaderMaterial
            ref={material}
            uniforms={uniforms}
            vertexShader={sculptureVertexShader}
            fragmentShader={sculptureFragmentShader}
            blending={AdditiveBlending}
            transparent
            depthTest={false}
            depthWrite={false}
          />
        </points>
      </group>
    </group>
  );
}

/** The tour leaves the visitor's place, circles the sculpture close by and returns. */
function placeTourCamera(progress: number, stand: Quaternion, position: Vector3, target: Vector3) {
  const ease = MathUtils.smootherstep(progress, 0, 1);
  const close = Math.sin(Math.min(1, progress * 1.15) * Math.PI);
  const distance = DISTANCE - close * 5.1;
  const turn = ease * Math.PI * 2;
  const height = Math.sin(progress * Math.PI * 2) * 1.5;
  position.set(Math.sin(turn) * distance, height, Math.cos(turn) * distance - DISTANCE);
  target.set(Math.cos(turn) * close * 0.8, height * 0.6, -Math.sin(turn) * close * 0.8 - DISTANCE);
  position.applyQuaternion(stand);
  target.applyQuaternion(stand);
}

const createUniforms = () => ({
  fog: { uTime: { value: 0 }, uAspect: { value: 1 }, uGlow: { value: 0 }, uLookYaw: { value: 0 }, uLookPitch: { value: 0 } },
  dust: { uTime: { value: 0 }, uStir: { value: 0 }, uPixelRatio: { value: 1 } },
});

function Scene({ index, look, empty, touring, onTourEnd, onSight, onFrame, reducedMotion }: RoomProps) {
  const compact = useThree((three) => three.size.width < 700);
  const [count] = useState(() => (compact ? 36_000 : 100_000));
  const [dust] = useState(() => createDust(compact ? 16_000 : 55_000));
  const [uniforms] = useState(createUniforms);
  const fogMaterial = useRef<ShaderMaterial>(null);
  const dustMaterial = useRef<ShaderMaterial>(null);
  const formed = useRef(0);
  const tour = useRef(0);
  const lift = useRef(0);
  const target = useRef(new Vector3());

  useEffect(() => () => dust.dispose(), [dust]);

  useFrame(({ camera, gl, size }, delta) => {
    const fog = fogMaterial.current?.uniforms;
    const specks = dustMaterial.current?.uniforms;
    if (!fog || !specks || !(camera instanceof PerspectiveCamera)) return;
    const step = Math.min(delta, 0.05);

    onSight(look.advance(step, reducedMotion));
    if (empty) formed.current = 0;
    onFrame(formed.current);

    if (!reducedMotion) for (const values of [fog, specks]) values.uTime!.value += step;
    specks.uPixelRatio!.value = gl.getPixelRatio();
    // Reduced motion skips every transition and shows the settled room.
    const settle = (from: number, to: number, speed: number) => (reducedMotion ? to : MathUtils.damp(from, to, speed, step));
    specks.uStir!.value = settle(specks.uStir!.value, formed.current < 0.6 ? 1 : 0, 2.4);
    fog.uAspect!.value = size.width / size.height;
    fog.uGlow!.value = settle(fog.uGlow!.value, formed.current, 3);
    fog.uLookYaw!.value = look.yaw;
    fog.uLookPitch!.value = look.pitch;

    // On phones the sculpture stands above the text.
    lift.current = settle(lift.current, compact && !touring ? 0.19 : 0, 3.2);
    camera.setViewOffset(size.width, size.height, 0, lift.current * size.height, size.width, size.height);

    if (touring) {
      tour.current = Math.min(1, tour.current + step / TOUR_SECONDS);
      placeTourCamera(tour.current, turnTowards(places[index] ?? { yaw: 0, pitch: 0 }), camera.position, target.current);
      camera.lookAt(target.current);
      if (tour.current >= 1) onTourEnd();
      return;
    }
    tour.current = 0;
    // A skipped tour glides back to the middle of the room.
    const glide = reducedMotion ? 1 : 1 - Math.exp(-step * (camera.position.lengthSq() < 0.0004 ? 1000 : 3.4));
    camera.position.multiplyScalar(1 - glide);
    camera.quaternion.slerp(turnTowards(look), glide);
  });

  const layer = { transparent: true, depthTest: false, depthWrite: false } as const;
  return (
    <>
      <mesh frustumCulled={false} renderOrder={-1}>
        <planeGeometry args={[2, 2]} />
        <shaderMaterial ref={fogMaterial} uniforms={uniforms.fog} vertexShader={fogVertexShader} fragmentShader={fogFragmentShader} depthTest={false} depthWrite={false} />
      </mesh>
      <points geometry={dust} frustumCulled={false}>
        <shaderMaterial ref={dustMaterial} uniforms={uniforms.dust} vertexShader={dustVertexShader} fragmentShader={dustFragmentShader} blending={AdditiveBlending} {...layer} />
      </points>
      {entries.map(({ id }, at) => {
        const away = Math.abs(at - index);
        return (
          <Figure
            key={id}
            id={id}
            place={places[at] ?? { yaw: 0, pitch: 0 }}
            count={count}
            compact={compact}
            active={at === index && !empty}
            near={Math.min(away, entries.length - away) <= 1}
            still={touring}
            onFormed={(value) => {
              formed.current = value;
            }}
            reducedMotion={reducedMotion}
          />
        );
      })}
      <LiquidPass enabled={false} glow={0.62} tint="#d9ccff" />
    </>
  );
}

/** The 3D room behind the archive's text. The visitor stands in the middle, the sculptures all around. */
export function Room(props: RoomProps) {
  if (!hasWebGL()) return null;
  return (
    <Canvas aria-hidden="true" dpr={[1, 1.5]} camera={{ position: [0, 0, 0.01], fov: FIELD_OF_VIEW }} gl={{ antialias: false, powerPreference: 'high-performance' }}>
      <Scene {...props} />
    </Canvas>
  );
}
