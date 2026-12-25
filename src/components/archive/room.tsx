'use client';

import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useEffect, useRef, useState, type RefObject } from 'react';
import {
  BackSide,
  BufferAttribute,
  BufferGeometry,
  Euler,
  MathUtils,
  Matrix4,
  PerspectiveCamera,
  Quaternion,
  Vector3,
  type Group,
  type ShaderMaterial,
} from 'three';
import { LiquidPass, type Slap } from '@/components/portrait/liquid';
import { entries } from '@/content/archive';
import { FIELD_OF_VIEW, placeAround, type Direction, type Look } from '@/lib/look';
import { getCloud } from '@/lib/sculptures';
import { useRevival } from '@/lib/use-revival';
import { hasWebGL } from '@/lib/webgl';
import { domeFragmentShader, domeVertexShader, sculptureFragmentShader, sculptureVertexShader } from './room-shaders';
import { getShot, TOUR_SECONDS } from './tour-shots';

export const places = placeAround(entries.length);

const NARROW = 700;
/** A phone held sideways. The styles use the same limits. */
const LOW = 500;

/** Whether the text stands below the sculpture instead of beside it. */
export const isStacked = (width: number, height: number) => width < NARROW && height > LOW;
/** The sculpture then stands this much higher, as a share of the height. */
export const STACKED_LIFT = 0.19;

const DISTANCE = 5.6;
/** The clouds of this many sculptures around the view are drawn. */
const AROUND = { large: 4, small: 3 } as const;
const PARTICLES = { large: 105_000, small: 34_000 } as const;
const RANK_SECONDS = 0.25;
/** Building a cloud takes a moment, so they are built one by one while the visitor reads the guide. */
const PAUSE_BETWEEN_CLOUDS_MS = 90;

interface RoomProps {
  look: Look;
  touring: boolean;
  /** Changes for every tour, so the next one can start from the beginning. */
  index: number;
  onTourEnd: () => void;
  /** Called on every frame with the sculpture in view, or null between them. */
  onSight: (index: number | null) => void;
  /** The latest blow of the mouse against a side of the screen. */
  slap: RefObject<Slap | null>;
  reducedMotion: boolean;
}

const wait = (time: number) => new Promise((resolve) => window.setTimeout(resolve, time));

async function buildCloud(index: number, count: number): Promise<BufferGeometry> {
  const { position, normal } = await getCloud(entries[index]!.id, count);
  const seeds = new Float32Array(count * 4);
  for (let at = 0; at < seeds.length; at += 1) seeds[at] = Math.random();
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(position, 3));
  geometry.setAttribute('normal', new BufferAttribute(normal, 3));
  geometry.setAttribute('aSeed', new BufferAttribute(seeds, 4));
  return geometry;
}

/** Builds every sculpture's particles, the closest first. */
function useClouds(look: Look, count: number) {
  const [clouds, setClouds] = useState<readonly (BufferGeometry | undefined)[]>([]);
  useEffect(() => {
    let cancelled = false;
    const built: BufferGeometry[] = [];
    const run = async () => {
      for (const index of look.rank()) {
        if (cancelled) return;
        try {
          const cloud = await buildCloud(index, count);
          built.push(cloud);
          if (cancelled) return cloud.dispose();
          setClouds((current) => Object.assign([...current], { [index]: cloud }));
        } catch (error) {
          console.error('A sculpture could not be built', error);
        }
        await wait(PAUSE_BETWEEN_CLOUDS_MS);
      }
    };
    void run();
    return () => {
      cancelled = true;
      built.forEach((cloud) => cloud.dispose());
    };
  }, [look, count]);
  return clouds;
}

const turnTowards = ({ yaw, pitch }: Direction, roll = 0) => new Quaternion().setFromEuler(new Euler(pitch, -yaw, roll, 'YXZ'));

interface FigureProps {
  index: number;
  cloud: BufferGeometry;
  look: Look;
  /** Holds the sculpture in view, or null. */
  sight: RefObject<number | null>;
  compact: boolean;
  touring: boolean;
  reducedMotion: boolean;
}

const createFigureUniforms = () => ({
  uTime: { value: 0 },
  uForm: { value: 0 },
  uLeave: { value: 0 },
  uWind: { value: 0 },
  uTour: { value: 0 },
  uMotion: { value: 1 },
  uPixelRatio: { value: 1 },
});

type FigureUniforms = Record<keyof ReturnType<typeof createFigureUniforms>, { value: number }>;

/** Moves a sculpture towards the state it should be in. */
function animate(values: FigureUniforms, wanted: number, touring: boolean, step: number, reducedMotion: boolean) {
  if (reducedMotion) {
    Object.assign(values.uForm, { value: wanted });
    Object.assign(values.uMotion, { value: 0 });
    return;
  }
  const approach = (from: number, to: number, speed: number) => from + (to - from) * Math.min(1, speed * step);
  const before = values.uForm.value;
  values.uTime.value += step;
  values.uForm.value = approach(before, wanted, 4.5);
  // Falling apart quickly throws the particles outwards for a moment.
  const falling = MathUtils.clamp((before - values.uForm.value) / step / 2.2, 0, 1);
  values.uLeave.value = approach(values.uLeave.value, falling, 5);
  values.uWind.value = approach(values.uWind.value, values.uForm.value > 0.85 ? 1 : 0, 1.6);
  values.uTour.value = approach(values.uTour.value, touring ? 1 : 0, 3.5);
}

/** One sculpture. It gathers out of a cloud as the visitor turns to it and bursts when they leave. */
function Figure({ index, cloud, look, sight, compact, touring, reducedMotion }: FigureProps) {
  const [uniforms] = useState(createFigureUniforms);
  const [stand] = useState(() => {
    const rotation = turnTowards(places[index] ?? { yaw: 0, pitch: 0 });
    return { rotation, position: new Vector3(0, 0, -DISTANCE).applyQuaternion(rotation) };
  });
  const group = useRef<Group>(null);
  const material = useRef<ShaderMaterial>(null);
  const sway = useRef(index);

  useFrame(({ gl }, delta) => {
    const values = material.current?.uniforms as FigureUniforms | undefined;
    if (!group.current || !values) return;
    const step = Math.min(delta, 0.05);
    const inView = sight.current === index;
    values.uPixelRatio.value = gl.getPixelRatio();
    animate(values, inView ? look.focus : 0, touring && inView, step, reducedMotion);
    if (reducedMotion) return;
    if (!touring) sway.current += step * 0.22;
    group.current.rotation.y = Math.sin(sway.current) * 0.26;
  });

  return (
    <group position={stand.position} quaternion={stand.rotation}>
      <group ref={group} scale={compact ? 0.56 : 0.95}>
        <points geometry={cloud} frustumCulled={false}>
          <shaderMaterial
            ref={material}
            uniforms={uniforms}
            vertexShader={sculptureVertexShader}
            fragmentShader={sculptureFragmentShader}
            transparent
            depthTest={false}
            depthWrite={false}
          />
        </points>
      </group>
    </group>
  );
}

const createDomeUniforms = () => ({
  uTime: { value: 0 },
  uFocus: { value: 0 },
  uFocusDirection: { value: new Vector3(0, 0, -1) },
  uLook: { value: new Vector3(0, 0, -1) },
});

/** The tour leaves the visitor's place, passes two points close to the sculpture and returns. */
function placeTourCamera(camera: PerspectiveCamera, index: number, seconds: number, home: Quaternion) {
  const stand = turnTowards(places[index] ?? { yaw: 0, pitch: 0 });
  const subject = new Vector3(0, 0, -DISTANCE).applyQuaternion(stand);
  const stops = [
    { position: new Vector3(), rotation: home },
    ...getShot(index).stops.map(([right, up, near]) => {
      const position = new Vector3(right, up, near - 1).multiplyScalar(DISTANCE).applyQuaternion(stand);
      return { position, rotation: new Quaternion().setFromRotationMatrix(new Matrix4().lookAt(position, subject, camera.up)) };
    }),
    { position: new Vector3(), rotation: home },
  ];
  const { times } = getShot(index);
  const leg = seconds < times[1] ? 0 : seconds < times[2] ? 1 : 2;
  const t = MathUtils.clamp((seconds - times[leg]!) / (times[leg + 1]! - times[leg]!), 0, 1);
  const eased = t < 0.5 ? 4 * t * t * t : 1 - (2 - 2 * t) ** 3 / 2;
  camera.position.lerpVectors(stops[leg]!.position, stops[leg + 1]!.position, eased);
  camera.quaternion.slerpQuaternions(stops[leg]!.rotation, stops[leg + 1]!.rotation, eased);
}

function Scene({ index, look, touring, onTourEnd, onSight, slap, reducedMotion }: RoomProps) {
  const stacked = useThree(({ size }) => isStacked(size.width, size.height));
  const screen = useThree(({ size }) => (Math.min(size.width / NARROW, size.height / LOW) < 1 ? 'small' : 'large'));
  const [count] = useState<number>(PARTICLES[screen]);
  const clouds = useClouds(look, count);
  const [around, setAround] = useState<readonly number[]>(() => look.rank().slice(0, AROUND[screen]));
  const [uniforms] = useState(createDomeUniforms);
  const dome = useRef<ShaderMaterial>(null);
  const sight = useRef<number | null>(null);
  const tour = useRef(0);
  const lift = useRef(stacked ? STACKED_LIFT : 0);
  const ranked = useRef(0);

  useFrame(({ camera, size }, delta) => {
    const fog = dome.current?.uniforms;
    if (!fog || !(camera instanceof PerspectiveCamera)) return;
    const step = Math.min(delta, 0.05);
    const settle = (from: number, to: number, speed: number) => (reducedMotion ? to : MathUtils.damp(from, to, speed, step));

    if (!touring) sight.current = look.advance(step, reducedMotion);
    onSight(sight.current);

    ranked.current += step;
    if (ranked.current > RANK_SECONDS) {
      ranked.current = 0;
      const rank = look.rank();
      const most = AROUND[screen];
      // One that has just dropped out stays a little longer, so clouds never flicker at the limit.
      const next = rank.filter((at, place) => place < most || (place === most && around.includes(at))).sort((a, b) => a - b);
      if (next.join() !== around.join()) setAround(next);
    }

    if (!reducedMotion) fog.uTime!.value += step;
    fog.uFocus!.value = look.focus;
    if (sight.current !== null) {
      (fog.uFocusDirection!.value as Vector3).set(0, 0, -1).applyQuaternion(turnTowards(places[sight.current]!));
    }

    lift.current = settle(lift.current, stacked && !touring ? STACKED_LIFT : 0, 3.2);
    camera.setViewOffset(size.width, size.height, 0, lift.current * size.height, size.width, size.height);

    const home = turnTowards(look, look.roll);
    if (touring) {
      tour.current += step;
      placeTourCamera(camera, index, tour.current, home);
      if (tour.current >= TOUR_SECONDS) onTourEnd();
    } else {
      tour.current = 0;
      // A skipped tour glides back to the middle of the room.
      const glide = reducedMotion || camera.position.lengthSq() < 0.0004 ? 1 : 1 - Math.exp(-step * 5);
      camera.position.multiplyScalar(1 - glide);
      camera.quaternion.slerp(home, glide);
    }
    camera.getWorldDirection(fog.uLook!.value as Vector3);
  });

  return (
    <>
      <mesh frustumCulled={false} renderOrder={-1} scale={20}>
        <sphereGeometry args={[1, 48, 24]} />
        <shaderMaterial
          ref={dome}
          uniforms={uniforms}
          vertexShader={domeVertexShader}
          fragmentShader={domeFragmentShader}
          side={BackSide}
          depthTest={false}
          depthWrite={false}
        />
      </mesh>
      {around.map((at) => {
        const cloud = clouds[at];
        return (
          cloud && (
            <Figure key={at} index={at} cloud={cloud} look={look} sight={sight} compact={stacked} touring={touring} reducedMotion={reducedMotion} />
          )
        );
      })}
      <LiquidPass enabled={false} glow={0.45} dark={0.75} slap={slap} />
    </>
  );
}

/** The 3D room behind the archive's text. The visitor stands in the middle, the sculptures all around. */
export function Room(props: RoomProps) {
  const { key, onCreated } = useRevival();
  if (!hasWebGL()) return null;
  return (
    <Canvas
      key={key}
      aria-hidden="true"
      flat
      dpr={[1, 1.5]}
      camera={{ position: [0, 0, 0], fov: FIELD_OF_VIEW, near: 0.05, far: 100 }}
      gl={{ antialias: false, powerPreference: 'high-performance' }}
      onCreated={onCreated}
    >
      <Scene {...props} />
    </Canvas>
  );
}
