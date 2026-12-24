import { DEPTH } from './protocol';

export interface Point {
  x: number;
  y: number;
  z: number;
}

/** The part of the camera picture shown, in camera pixels. */
export interface Crop {
  left: number;
  top: number;
  width: number;
  height: number;
}

const NOSE_TIP = 1;
const EARS = [234, 454] as const;
/** Depth of everything that is not the face, 0 to 255. */
const REST = 72;
/** How far the surface continues past the face, in pixels, and how much it falls with each one. */
const EDGE_RINGS = 11;
const EDGE_DROP = 3;
const EAR_LEVEL = 0.42;
const NOSE_LEVEL = 0.86;

/** The library lists the face mesh as edges, three per triangle. This recovers the triangles. */
export function toTriangles(edges: readonly { start: number; end: number }[]): number[] {
  const triangles: number[] = [];
  for (let edge = 0; edge + 2 < edges.length; edge += 3) {
    const first = edges[edge];
    const second = edges[edge + 1];
    if (!first || !second) continue;
    const third = second.start === first.start || second.start === first.end ? second.end : second.start;
    triangles.push(first.start, first.end, third);
  }
  return triangles;
}

/** Fills a small picture with the distance of the face mesh, closest surface winning. */
export function drawDepth(points: readonly Point[], triangles: readonly number[], crop: Crop, sourceWidth: number, sourceHeight: number) {
  const { width, height } = DEPTH;
  const map = new Uint8Array(width * height);
  const nose = points[NOSE_TIP];
  const leftEar = points[EARS[0]];
  const rightEar = points[EARS[1]];
  if (!nose || !leftEar || !rightEar) return map.fill(REST);

  const earDepth = (leftEar.z + rightEar.z) / 2;
  const noseToEar = Math.max(0.02, earDepth - nose.z);
  const placed = points.map((point) => ({
    x: (1 - (point.x * sourceWidth - crop.left) / crop.width) * width,
    y: ((point.y * sourceHeight - crop.top) / crop.height) * height,
    level: Math.min(0.95, Math.max(0.1, EAR_LEVEL + ((earDepth - point.z) / noseToEar) * (NOSE_LEVEL - EAR_LEVEL))),
  }));

  for (let index = 0; index < triangles.length; index += 3) {
    const a = placed[triangles[index] ?? -1];
    const b = placed[triangles[index + 1] ?? -1];
    const c = placed[triangles[index + 2] ?? -1];
    if (!a || !b || !c) continue;
    const area = (b.x - a.x) * (c.y - a.y) - (c.x - a.x) * (b.y - a.y);
    if (Math.abs(area) < 1e-6) continue;
    const fromX = Math.max(0, Math.floor(Math.min(a.x, b.x, c.x)));
    const toX = Math.min(width - 1, Math.ceil(Math.max(a.x, b.x, c.x)));
    const fromY = Math.max(0, Math.floor(Math.min(a.y, b.y, c.y)));
    const toY = Math.min(height - 1, Math.ceil(Math.max(a.y, b.y, c.y)));
    for (let y = fromY; y <= toY; y += 1) {
      for (let x = fromX; x <= toX; x += 1) {
        const px = x + 0.5 - a.x;
        const py = y + 0.5 - a.y;
        const towardsB = (px * (c.y - a.y) - (c.x - a.x) * py) / area;
        const towardsC = ((b.x - a.x) * py - px * (b.y - a.y)) / area;
        if (towardsB < -0.001 || towardsC < -0.001 || towardsB + towardsC > 1.001) continue;
        const level = a.level + towardsB * (b.level - a.level) + towardsC * (c.level - a.level);
        const pixel = y * width + x;
        map[pixel] = Math.max(map[pixel] ?? 0, Math.round(level * 255));
      }
    }
  }
  return continueOutwards(map);
}

/** Lets the edge of the face curve away gently, where a sudden step would draw a line around it. */
function continueOutwards(map: Uint8Array<ArrayBuffer>) {
  const { width, height } = DEPTH;
  for (let ring = 0; ring < EDGE_RINGS; ring += 1) {
    const before = map.slice();
    for (let y = 1; y < height - 1; y += 1) {
      for (let x = 1; x < width - 1; x += 1) {
        const pixel = y * width + x;
        if (before[pixel]) continue;
        let sum = 0;
        let neighbours = 0;
        for (const step of [-1, 1, -width, width, -width - 1, -width + 1, width - 1, width + 1]) {
          const level = before[pixel + step] ?? 0;
          if (!level) continue;
          sum += level;
          neighbours += 1;
        }
        if (neighbours) map[pixel] = Math.max(1, sum / neighbours - EDGE_DROP);
      }
    }
  }
  for (let pixel = 0; pixel < map.length; pixel += 1) map[pixel] ||= REST;
  return map;
}
