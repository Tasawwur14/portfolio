import { BufferAttribute, BufferGeometry, MathUtils, Vector3 } from 'three';
import { findHidden, loadHead } from '@/lib/head-scan';
import { createRandom, createSampler } from '@/lib/surface';

/** Height of the whole scan, neck and shoulders included. */
const SCAN = 5.6;
/** The head leans back a little, with the chin forward. */
const LEAN = 0.27;
/** Share of particles that leave the skin. */
const FLYING_SHARE = 0.36;
/** Threads start at this many places along the outline, spread over its whole height. */
const LEVELS = 13;
const THREADS_PER_LEVEL = 8;
/** Below this the scan is neck, which fades out. */
const JAW = -0.2;
const NECK_END = -0.75;
const TOP = 2.8;

const turnToSide = (geometry: BufferGeometry) => geometry.rotateY(Math.PI / 2).rotateZ(LEAN);

/** The front of the face is dense. The skull behind it is only a veil. */
function importance({ x, y, z }: Vector3): number {
  const front = MathUtils.smoothstep(x, 0.15, 1.35);
  const middle = 1 - MathUtils.smoothstep(Math.abs(z), 0.65, 1.3);
  const features = MathUtils.smoothstep(y, -1.2, -0.5) * (1 - MathUtils.smoothstep(y, 1.3, 2.2) * 0.75);
  const neck = MathUtils.smoothstep(y, NECK_END, JAW);
  return (0.13 + 4.6 * front * middle * features) * neck;
}

interface Thread {
  point: Vector3;
  normal: Vector3;
  /** 0 at the chin, 1 at the crown. Neighbours are carried by the same current. */
  level: number;
}

/** Picks the places on the outline, as seen by the visitor, where threads of particles leave. */
function findThreads(sample: (points: Float32Array, normals: Float32Array, offset: number) => void): Thread[] {
  const threads: Thread[] = [];
  const members = new Uint8Array(LEVELS);
  const point = new Float32Array(3);
  const normal = new Float32Array(3);
  for (let tries = 0; tries < 60_000 && threads.length < LEVELS * THREADS_PER_LEVEL; tries += 1) {
    sample(point, normal, 0);
    const [, y = 0] = point;
    const [, , towardsViewer = 0] = normal;
    if (y < JAW || towardsViewer < 0 || towardsViewer > 0.55) continue;
    const row = Math.min(LEVELS - 1, Math.floor(((y - JAW) / (TOP - JAW)) * LEVELS));
    if ((members[row] ?? 0) >= THREADS_PER_LEVEL) continue;
    members[row] = (members[row] ?? 0) + 1;
    threads.push({ point: new Vector3().fromArray(point), normal: new Vector3().fromArray(normal), level: (row + 0.5) / LEVELS });
  }
  return threads;
}

/**
 * Scatters fine particles over the head, turned to face right. About a third start on the outline
 * instead and are carried away by the wind, one behind the other, as thin threads.
 */
export async function createHeadPoints(count: number): Promise<BufferGeometry> {
  const head = turnToSide(await loadHead(SCAN));
  const hidden = findHidden(head, new Vector3(0, 1, 0));
  const random = createRandom(20261224);
  const visible = (weight: (middle: Vector3) => number) =>
    createSampler(head, random, (middle, triangle) => (hidden[triangle] ? 0 : weight(middle)));
  const onSkin = visible(importance);
  // Most threads leave from the profile, because that is where most of the skin's particles are.
  const threads = findThreads(onSkin);

  const position = new Float32Array(count * 3);
  const normal = new Float32Array(count * 3);
  const seed = new Float32Array(count * 4);
  const look = new Float32Array(count * 2);
  for (let index = 0; index < count; index += 1) {
    const at = index * 3;
    const flies = random() < FLYING_SHARE;
    const thread = flies ? threads[Math.floor(random() * threads.length)] : undefined;
    if (thread) {
      // A hair's width below the skin, so threads seem to come out of it.
      const depth = 0.02 + random() * 0.03;
      thread.point.toArray(position, at);
      thread.normal.toArray(normal, at);
      for (let axis = 0; axis < 3; axis += 1) {
        position[at + axis] = (position[at + axis] ?? 0) - (normal[at + axis] ?? 0) * depth + (random() - 0.5) * 0.026;
      }
    } else {
      onSkin(position, normal, at);
    }
    seed.set([random(), thread?.level ?? random(), thread ? 1 : 0, random()], index * 4);
    // Mostly dust, some grains, and very few sparks.
    const kind = random();
    const size = kind < 0.8 ? 0.4 + random() * 0.55 : kind < 0.986 ? 0.95 + random() * 0.75 : 1.8 + random();
    look.set([size, kind < 0.986 ? 0 : 0.6 + random() * 0.4], index * 2);
  }
  head.dispose();

  const points = new BufferGeometry();
  points.setAttribute('position', new BufferAttribute(position, 3));
  points.setAttribute('normal', new BufferAttribute(normal, 3));
  points.setAttribute('aSeed', new BufferAttribute(seed, 4));
  points.setAttribute('aLook', new BufferAttribute(look, 2));
  return points;
}
