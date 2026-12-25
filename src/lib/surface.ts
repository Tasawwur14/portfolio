import { Vector3, type BufferGeometry } from 'three';

/** Same sequence on every visit, so shapes always look the same. */
export function createRandom(seed: number) {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

/** How much a triangle attracts particles. Zero keeps it empty. */
export type Weight = (middle: Vector3, triangle: number, facing: Vector3, lowest: number) => number;

/** Spreads random points over a shape without shared corners, evenly unless a weight says otherwise. */
export function createSampler(geometry: BufferGeometry, random: () => number, weight: Weight = () => 1) {
  const position = geometry.getAttribute('position').array;
  const normal = geometry.getAttribute('normal').array;
  const triangles = position.length / 9;
  const totals = new Float64Array(triangles);
  const a = new Vector3();
  const b = new Vector3();
  const c = new Vector3();
  const middle = new Vector3();
  let sum = 0;
  for (let triangle = 0; triangle < triangles; triangle += 1) {
    a.fromArray(position, triangle * 9);
    b.fromArray(position, triangle * 9 + 3);
    c.fromArray(position, triangle * 9 + 6);
    middle.copy(a).add(b).add(c).divideScalar(3);
    const lowest = Math.min(a.y, b.y, c.y);
    const facing = b.sub(a).cross(c.sub(a));
    const area = facing.length() / 2;
    if (area > 0) sum += area * weight(middle, triangle, facing.divideScalar(area * 2), lowest);
    totals[triangle] = sum;
  }

  const find = (target: number) => {
    let low = 0;
    let high = triangles - 1;
    while (low < high) {
      const half = (low + high) >> 1;
      if ((totals[half] ?? 0) < target) low = half + 1;
      else high = half;
    }
    return low;
  };

  /** Writes one point and the direction its surface faces. */
  return (points: Float32Array, normals: Float32Array, offset: number) => {
    const start = find(random() * sum) * 9;
    const root = Math.sqrt(random());
    const v = random();
    const first = 1 - root;
    const second = root * (1 - v);
    const third = root * v;
    for (let axis = 0; axis < 3; axis += 1) {
      const at = start + axis;
      points[offset + axis] = first * (position[at] ?? 0) + second * (position[at + 3] ?? 0) + third * (position[at + 6] ?? 0);
      normals[offset + axis] = first * (normal[at] ?? 0) + second * (normal[at + 3] ?? 0) + third * (normal[at + 6] ?? 0);
    }
  };
}
