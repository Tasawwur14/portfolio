import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CatmullRomCurve3,
  CylinderGeometry,
  ExtrudeGeometry,
  LineCurve3,
  MathUtils,
  Shape,
  SphereGeometry,
  TorusGeometry,
  TubeGeometry,
  Vector3,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { SculptureId } from '@/content/archive';
import loadRun from '@/content/load-run.json';
import { findHidden, loadHead } from './head-scan';
import { createRandom, createSampler } from './surface';

/** Every sculpture is built here from simple shapes, and stands about four units tall. */
const HEIGHT = 4.2;
const WIDTH = 3.4;
/** The shoulders fade out, so this one may be wider without reaching the text. */
const PERSON_WIDTH = 5;

const tube = (points: [number, number, number][], radius: number) =>
  new TubeGeometry(new CatmullRomCurve3(points.map((point) => new Vector3(...point))), 90, radius, 10, false);

/** Gives a part more or fewer particles for its size. Small details need more to be seen. */
function dense(part: BufferGeometry, amount: number) {
  part.userData.density = amount;
  return part;
}

/** Joins parts into one shape whose triangles do not share corners. */
function join(parts: BufferGeometry[]): BufferGeometry {
  const plain = parts.map((part) => {
    const single = part.index ? part.toNonIndexed() : part;
    for (const name of Object.keys(single.attributes)) {
      if (name !== 'position' && name !== 'normal') single.deleteAttribute(name);
    }
    const density = new Float32Array(single.getAttribute('position').count).fill((part.userData.density as number | undefined) ?? 1);
    return single.setAttribute('density', new BufferAttribute(density, 1));
  });
  const merged = mergeGeometries(plain);
  if (!merged) throw new Error('The parts of a sculpture could not be joined');
  return merged;
}

/** A paper plane with the loop it has just flown. */
function paperPlane() {
  type Point = [number, number, number];
  const nose: Point = [0, 0.1, 2.1];
  const [leftTip, rightTip]: Point[] = [[-1.7, 0.4, -1.5], [1.7, 0.4, -1.5]];
  const [leftFold, rightFold, keel]: Point[] = [[-0.2, 0.05, -1.3], [0.2, 0.05, -1.3], [0, -0.75, -1.15]];
  const faces = [nose, leftFold!, leftTip!, nose, rightTip!, rightFold!, nose, leftFold!, keel!, nose, keel!, rightFold!].flat();
  const paper = new BufferGeometry();
  paper.setAttribute('position', new BufferAttribute(new Float32Array(faces), 3));
  paper.computeVertexNormals();
  const edges = [leftTip!, rightTip!, leftFold!, rightFold!].map((end) =>
    dense(new TubeGeometry(new LineCurve3(new Vector3(...nose), new Vector3(...end)), 60, 0.018, 8), 4),
  );
  const plane = [paper, ...edges].map((part) => {
    const { density } = part.userData;
    return dense(part.rotateX(1.3).rotateZ(2.2).translate(0.6, 0.7, 0), (density as number | undefined) ?? 1);
  });
  const trail = tube([[-0.2, 0.1, -0.9], [-1.2, -0.5, -0.8], [-1.6, -1.4, -0.2], [-0.7, -1.9, 0.4], [0.1, -1.3, 0.2], [-0.7, -0.9, -0.5], [-2.1, -1.6, -0.9]], 0.03);
  return join([...plane, dense(trail, 1.6)]);
}

/** The recorded load test, bent into a ring. Bar height is the number of simulated people. */
function loadRing() {
  const { series } = loadRun;
  const peak = Math.max(...series.map((bucket) => bucket.users));
  const bars = series.map((bucket, index) => {
    const height = 0.12 + (bucket.users / peak) * 2.6;
    const turn = (index / series.length) * Math.PI * 2;
    return new BoxGeometry(0.15, height, 0.32).translate(0, height / 2, 1.75).rotateY(turn);
  });
  const base = new TorusGeometry(1.75, 0.05, 12, 160).rotateX(Math.PI / 2);
  return join([...bars, base]).rotateX(0.32);
}

/** A telephone handset, ringing. */
function handset() {
  const grip = tube([[-1.72, -0.12, 0], [-1.45, 0.3, 0], [-0.7, 0.52, 0], [0, 0.57, 0], [0.7, 0.52, 0], [1.45, 0.3, 0], [1.72, -0.12, 0]], 0.25).scale(1, 1, 1.35);
  const end = (side: number) => [
    new CylinderGeometry(0.5, 0.6, 0.42, 64, 4).rotateZ(side * 0.16).translate(side * 1.62, -0.3, 0),
    dense(new TorusGeometry(0.6, 0.035, 10, 80).rotateX(Math.PI / 2).rotateZ(side * 0.16).translate(side * 1.585, -0.51, 0), 3),
  ];
  const waves = [0.5, 0.85, 1.2].map((radius) =>
    dense(new TorusGeometry(radius, 0.025, 8, 60, Math.PI * 0.5).rotateZ(Math.PI * 0.25).translate(1.75, 0.35, 0), 2.5),
  );
  return join([grip, ...end(-1), ...end(1), ...waves]).rotateX(-0.35).rotateZ(0.45);
}

/** Portal screens, one behind another. */
function screens() {
  const parts: BufferGeometry[] = [];
  for (let layer = 0; layer < 5; layer += 1) {
    const x = (layer - 2) * 0.42;
    const y = (layer - 2) * 0.3;
    const z = (2 - layer) * -0.72;
    const add = (width: number, height: number, left: number, top: number) =>
      parts.push(new BoxGeometry(width, height, 0.035).translate(x + left, y + top, z));
    add(2.7, 0.05, 0, 0.95);
    add(2.7, 0.05, 0, -0.95);
    add(0.05, 1.9, -1.35, 0);
    add(0.05, 1.9, 1.35, 0);
    add(2.6, 0.2, 0, 0.8);
    add(0.5, 1.45, -1, -0.1);
    for (let card = 0; card < 3; card += 1) add(0.5, 0.45, -0.3 + card * 0.62, 0.35);
    for (let row = 0; row < 3; row += 1) add(1.74, 0.14, 0.32, -0.15 - row * 0.27);
  }
  return join(parts).rotateY(0.5);
}

/** Six rings for six months, wound together by one line. */
function months() {
  const rings = Array.from({ length: 6 }, (_, index) =>
    new TorusGeometry(0.75 + index * 0.17, 0.05 + index * 0.008, 14, 140).rotateX(Math.PI / 2 + 0.12).translate(0, (index - 2.5) * 0.72, 0),
  );
  const line: [number, number, number][] = Array.from({ length: 80 }, (_, index) => {
    const progress = index / 79;
    const radius = 0.75 + progress * 0.85;
    const turn = progress * Math.PI * 7;
    return [Math.cos(turn) * radius, (progress - 0.5) * 3.9, Math.sin(turn) * radius];
  });
  return join([...rings, new TubeGeometry(new CatmullRomCurve3(line.map((point) => new Vector3(...point))), 400, 0.045, 8, false)]);
}

/** A honeycomb wrapped around nothing, as a trap should be. */
function honeycomb() {
  const cells: BufferGeometry[] = [];
  for (let row = 0; row < 7; row += 1) {
    const y = (row - 3) * 0.54;
    const radius = 1.55 * Math.cos((y / 4.1) * Math.PI);
    const count = Math.max(3, Math.round((radius * Math.PI * 2) / 0.62));
    for (let column = 0; column < count; column += 1) {
      const turn = ((column + (row % 2) / 2) / count) * Math.PI * 2;
      cells.push(new TorusGeometry(0.29, 0.045, 8, 6).translate(0, 0, radius).rotateY(turn).translate(0, y, 0));
    }
  }
  return join(cells);
}

/** An eye: ball, iris, pupil and lids. */
function eye() {
  const ball = dense(new SphereGeometry(1.35, 96, 64), 0.45);
  const iris = [0.3, 0.7].map((radius) => dense(new TorusGeometry(radius, 0.035, 10, 90).translate(0, 0, Math.sqrt(1.38 ** 2 - radius ** 2)), 7));
  const fibres = Array.from({ length: 56 }, (_, index) =>
    dense(new BoxGeometry(0.022, 0.32, 0.02).translate(0, 0.5, 1.29).rotateZ((index / 56) * Math.PI * 2), 7),
  );
  const lid = (side: number) =>
    dense(tube([[-2.1, 0, 0.35], [-1.15, side * 0.95, 1.15], [0, side * 1.22, 1.35], [1.15, side * 0.95, 1.15], [2.1, 0, 0.35]], 0.08), 1.5);
  return join([ball, ...iris, ...fibres, lid(1), lid(-1)]).rotateY(-0.35);
}

/** A heart with a heartbeat running through it. */
function heart() {
  const outline = new Shape();
  outline.moveTo(0, -1.55);
  outline.bezierCurveTo(-2.6, 0.2, -1.55, 2.05, 0, 0.95);
  outline.bezierCurveTo(1.55, 2.05, 2.6, 0.2, 0, -1.55);
  const body = new ExtrudeGeometry(outline, { depth: 0.35, bevelEnabled: true, bevelThickness: 0.42, bevelSize: 0.32, bevelSegments: 12, curveSegments: 40 });
  body.translate(0, 0, -0.17);
  const beat = tube([[-2.7, 0.1, 0.75], [-1.1, 0.1, 0.8], [-0.75, 0.5, 0.8], [-0.35, -0.75, 0.8], [0.1, 1, 0.8], [0.5, -0.35, 0.8], [0.8, 0.1, 0.8], [2.7, 0.1, 0.75]], 0.05);
  return join([dense(body, 0.55), dense(beat, 9)]).rotateY(0.25);
}

/** An envelope with its flap open. */
function envelope() {
  const edge = (from: [number, number, number], to: [number, number, number]) =>
    dense(new TubeGeometry(new LineCurve3(new Vector3(...from), new Vector3(...to)), 60, 0.03, 8), 4);
  const frame = (width: number, bottom: number, top: number, z: number) => [
    edge([-width, bottom, z], [width, bottom, z]),
    edge([-width, top, z], [width, top, z]),
    edge([-width, bottom, z], [-width, top, z]),
    edge([width, bottom, z], [width, top, z]),
  ];
  const body = dense(new BoxGeometry(3.2, 2, 0.16), 0.3);
  const folds = [
    edge([-1.6, 1, 0.1], [0, -0.3, 0.14]),
    edge([1.6, 1, 0.1], [0, -0.3, 0.14]),
    edge([-1.6, -1, 0.1], [-0.35, 0, 0.12]),
    edge([1.6, -1, 0.1], [0.35, 0, 0.12]),
  ];
  const sheet = dense(new BoxGeometry(2.6, 1, 0.04).translate(0, 1.5, -0.02), 0.3);
  const lines = Array.from({ length: 3 }, (_, index) =>
    dense(new BoxGeometry(2 - (index % 2) * 0.6, 0.06, 0.05).translate(-(index % 2) * 0.3, 1.72 - index * 0.24, 0.04), 4),
  );
  return join([body, ...frame(1.6, -1, 1, 0.1), ...folds, sheet, ...frame(1.3, 1, 2, 0), ...lines]).rotateX(-0.15).rotateY(-0.4);
}

/** A head whose shoulders dissolve. The face gets most of the particles. */
async function person() {
  const head = await loadHead(5.6);
  const hidden = findHidden(head, new Vector3(0, 1.2, 0));
  const position = head.getAttribute('position');
  const density = new Float32Array(position.count);
  for (let corner = 0; corner < position.count; corner += 1) {
    const y = position.getY(corner);
    // The neck folds inwards, so only the head itself has an inside to leave out.
    const inside = y > -0.6 && hidden[Math.floor(corner / 3)];
    const face = MathUtils.smoothstep(position.getZ(corner), 0, 1.1) * MathUtils.smoothstep(y, -0.9, -0.2);
    const shoulders = (1 - MathUtils.smoothstep(Math.abs(position.getX(corner)), 1.2, 2.3)) * MathUtils.smoothstep(y, -2.75, -1.7);
    density[corner] = inside ? 0 : (0.3 + face * 2.4) * shoulders;
  }
  return head.setAttribute('density', new BufferAttribute(density, 1)).rotateY(-0.35);
}

const builders: Record<SculptureId, () => BufferGeometry | Promise<BufferGeometry>> = {
  about: person,
  'messaging-engine': paperPlane,
  pulsetest: loadRing,
  'callkeep-patch': handset,
  'admin-platform': screens,
  experience: months,
  honeypot: honeycomb,
  glaucoma: eye,
  'sehat-sathi': heart,
  contact: envelope,
};

const shapes = new Map<SculptureId, Promise<BufferGeometry>>();

/** The solid shape, centred and scaled to fit the room. Built once per visit. */
export function getShape(id: SculptureId): Promise<BufferGeometry> {
  let shape = shapes.get(id);
  if (!shape) {
    shape = Promise.resolve(builders[id]()).then((geometry) => {
      geometry.center();
      geometry.computeBoundingBox();
      const size = geometry.boundingBox?.getSize(new Vector3()) ?? new Vector3(1, 1, 1);
      const width = id === 'about' ? PERSON_WIDTH : WIDTH;
      const scale = Math.min(HEIGHT / size.y, width / Math.max(size.x, size.z));
      return geometry.scale(scale, scale, scale);
    });
    // A failed download is forgotten, so moving back to this sculpture tries again.
    shape.catch(() => shapes.delete(id));
    shapes.set(id, shape);
  }
  return shape;
}

export interface Cloud {
  position: Float32Array;
  normal: Float32Array;
}

/** The same shape as loose particles. */
export async function getCloud(id: SculptureId, count: number): Promise<Cloud> {
  const shape = await getShape(id);
  const density = shape.getAttribute('density');
  const sample = createSampler(shape, createRandom(7919), (_, triangle) => density.getX(triangle * 3));
  const cloud: Cloud = { position: new Float32Array(count * 3), normal: new Float32Array(count * 3) };
  for (let index = 0; index < count; index += 1) sample(cloud.position, cloud.normal, index * 3);
  return cloud;
}
