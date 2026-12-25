import { BufferAttribute, BufferGeometry, MathUtils, Vector3 } from 'three';
import { findHidden, loadHead } from '@/lib/head-scan';
import { createRandom, createSampler, type Weight } from '@/lib/surface';

/** Height of the finished head from just under the chin to the crown. Everything below assumes it. */
export const HEAD_HEIGHT = 3.65;

/** Height of the whole scan while it is being cut, shoulders included. */
const SCAN = 5.6;
/** The head leans back a little, with the chin forward. */
const LEAN = 0.42;
/** Everything lower than this belongs to the neck and is left out. */
const CUT = -0.25;

/** Share of particles that leave the skin. */
const FLYING_SHARE = 0.36;
/** Threads start in this many rows, spread over the height of the head. */
const ROWS = 12;
const THREADS_PER_ROW = 8;

/** Turns the scan to face right, cuts off the neck and puts the rest around the origin. */
async function prepareHead(): Promise<{ head: BufferGeometry; hidden: Uint8Array; bottom: number }> {
  const head = (await loadHead(SCAN)).rotateY(Math.PI / 2).rotateZ(LEAN);
  const hidden = findHidden(head);
  const position = head.getAttribute('position');
  const low = new Vector3(Infinity, CUT, Infinity);
  const high = new Vector3(-Infinity, -Infinity, -Infinity);
  const corner = new Vector3();
  for (let index = 0; index < position.count; index += 1) {
    corner.fromBufferAttribute(position, index);
    if (corner.y < CUT) continue;
    low.min(corner);
    high.max(corner);
  }
  const middle = low.clone().add(high).multiplyScalar(0.5);
  const scale = HEAD_HEIGHT / (high.y - CUT);
  head.translate(-middle.x, -middle.y, -middle.z).scale(scale, scale, scale);
  return { head, hidden, bottom: -HEAD_HEIGHT / 2 };
}

/** The face is dense, and densest along its middle line, which draws a sharp profile. The skull is a veil. */
const importance = ({ x, y, z }: Vector3, facing: Vector3): number => {
  const front = MathUtils.smoothstep(x, -0.15, 0.85);
  const middle = 1 - MathUtils.smoothstep(Math.abs(z), 0.6, 1.25);
  const features = MathUtils.smoothstep(y, -1.45, -0.85) * (1 - MathUtils.smoothstep(y, 0.85, 1.55));
  const profile = 1 - MathUtils.smoothstep(Math.abs(facing.z), 0.12, 0.55);
  return 0.16 + front * middle * features * (6.4 + 5.4 * profile);
};

interface Thread {
  point: Vector3;
  normal: Vector3;
  /** 0 at the chin, 1 at the crown. Neighbours are carried by the same current. */
  level: number;
}

type Sample = (points: Float32Array, normals: Float32Array, offset: number) => void;

/** Picks the places along the outline, as the visitor sees it, where threads of particles leave. */
function findThreads(sample: Sample): Thread[] {
  const threads: Thread[] = [];
  const members = new Uint8Array(ROWS);
  const point = new Float32Array(3);
  const normal = new Float32Array(3);
  for (let tries = 0; tries < 60_000 && threads.length < ROWS * THREADS_PER_ROW; tries += 1) {
    sample(point, normal, 0);
    const facing = new Vector3().fromArray(normal).normalize();
    if (facing.z < -0.05 || facing.z > 0.65) continue;
    const row = MathUtils.clamp(Math.floor(((point[1] ?? 0) / HEAD_HEIGHT + 0.5) * ROWS), 0, ROWS - 1);
    if ((members[row] ?? 0) >= THREADS_PER_ROW) continue;
    members[row] = (members[row] ?? 0) + 1;
    threads.push({ point: new Vector3().fromArray(point), normal: facing, level: (row + 0.5) / ROWS });
  }
  return threads;
}

/**
 * Scatters fine particles over the head, turned to face right. About a third also know a place on the
 * outline, where the wind carries them off one behind the other as thin threads.
 */
export async function createHeadPoints(count: number): Promise<BufferGeometry> {
  const { head, hidden, bottom } = await prepareHead();
  const random = createRandom(20261224);
  const weight: Weight = (middle, triangle, facing, lowest) => (hidden[triangle] || lowest < bottom ? 0 : importance(middle, facing));
  const onSkin = createSampler(head, random, weight);
  const threads = findThreads(onSkin);

  const position = new Float32Array(count * 3);
  const normal = new Float32Array(count * 3);
  const origin = new Float32Array(count * 3);
  const originNormal = new Float32Array(count * 3);
  const seed = new Float32Array(count * 3);
  const look = new Float32Array(count * 2);
  for (let index = 0; index < count; index += 1) {
    const at = index * 3;
    onSkin(position, normal, at);
    const thread = random() < FLYING_SHARE ? threads[Math.floor(random() * threads.length)] : undefined;
    if (thread) {
      // A hair's width below the skin, so threads seem to come out of it.
      const depth = 0.02 + random() * 0.035;
      thread.normal.toArray(originNormal, at);
      const { point, normal: out } = thread;
      origin.set([point.x - out.x * depth, point.y - out.y * depth, point.z - out.z * depth], at);
      for (let axis = 0; axis < 3; axis += 1) origin[at + axis] = (origin[at + axis] ?? 0) + (random() - 0.5) * 0.025;
    }
    seed.set([random(), thread?.level ?? random(), thread ? 1 : 0], at);
    // Mostly dust, some grains, and very few sparks.
    const kind = random();
    const size = kind < 0.78 ? 0.38 + random() * 0.55 : kind < 0.985 ? 0.95 + random() * 0.8 : 1.8 + random();
    look.set([size, kind < 0.985 ? 0.3 * random() ** 8 : 0.9 + random() * 0.4], index * 2);
  }
  head.dispose();

  const points = new BufferGeometry();
  points.setAttribute('position', new BufferAttribute(position, 3));
  points.setAttribute('normal', new BufferAttribute(normal, 3));
  points.setAttribute('aOrigin', new BufferAttribute(origin, 3));
  points.setAttribute('aOriginNormal', new BufferAttribute(originNormal, 3));
  points.setAttribute('aSeed', new BufferAttribute(seed, 3));
  points.setAttribute('aLook', new BufferAttribute(look, 2));
  return points;
}
