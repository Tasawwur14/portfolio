import { Mesh, Vector3, type BufferGeometry } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

/** Head scan by Lee Perry-Smith, CC BY 3.0. Credited on the plain text page. */
const HEAD_URL = '/models/head.glb';

/** Loads the scan facing the viewer, centred, at the given height. Triangles do not share corners. */
export async function loadHead(height: number): Promise<BufferGeometry> {
  const { scene } = await new GLTFLoader().loadAsync(HEAD_URL);
  let source: BufferGeometry | undefined;
  scene.traverse((object) => {
    if (object instanceof Mesh) source ??= object.geometry as BufferGeometry;
  });
  if (!source) throw new Error('The head model contains no mesh');
  const head = source.index ? source.toNonIndexed() : source.clone();
  head.center();
  head.computeBoundingBox();
  const size = head.boundingBox?.getSize(new Vector3()).y ?? 1;
  return head.scale(height / size, height / size, height / size);
}

const CELLS = 96;
/** How far behind the outermost surface a triangle may lie and still count as skin, in cells. */
const TOLERANCE = 1.6;
/** Corners, middles of the sides and the centre: enough to leave no holes between small triangles. */
const SAMPLES = [
  [1, 0, 0], [0, 1, 0], [0, 0, 1], [0.5, 0.5, 0], [0, 0.5, 0.5], [0.5, 0, 0.5], [1 / 3, 1 / 3, 1 / 3],
] as const;

/** All around the head and from above. Never from below, where the open neck would show the inside. */
function createViews(): Vector3[] {
  const views = [new Vector3(0, 1, 0)];
  for (const height of [-0.25, 0.15, 0.7]) {
    for (let turn = 0; turn < 10; turn += 1) {
      const angle = ((turn + height) / 10) * Math.PI * 2;
      views.push(new Vector3(Math.cos(angle), height, Math.sin(angle)).normalize());
    }
  }
  return views;
}

/**
 * The scan also models the inside of the mouth and the eye sockets. This looks at the head from many
 * sides and marks every triangle that can never be seen.
 */
export function findHidden(head: BufferGeometry): Uint8Array {
  const position = head.getAttribute('position').array;
  const triangles = position.length / 9;
  head.computeBoundingSphere();
  const { center, radius } = head.boundingSphere!;
  const cell = (radius * 2) / CELLS;
  const hidden = new Uint8Array(triangles).fill(1);
  const nearest = new Float32Array(CELLS * CELLS);
  const corners = [new Vector3(), new Vector3(), new Vector3()] as const;
  const point = new Vector3();
  const facing = new Vector3();

  const load = (triangle: number) => corners.forEach((corner, index) => corner.fromArray(position, triangle * 9 + index * 3).sub(center));

  for (const view of createViews()) {
    const right = new Vector3(view.y > 0.99 ? 1 : 0, view.y > 0.99 ? 0 : 1, 0).cross(view).normalize();
    const up = view.clone().cross(right);
    const locate = (at: Vector3) => {
      const column = Math.min(CELLS - 1, Math.max(0, Math.floor(at.dot(right) / cell + CELLS / 2)));
      const row = Math.min(CELLS - 1, Math.max(0, Math.floor(at.dot(up) / cell + CELLS / 2)));
      return row * CELLS + column;
    };
    nearest.fill(-Infinity);
    for (let triangle = 0; triangle < triangles; triangle += 1) {
      load(triangle);
      for (const [a, b, c] of SAMPLES) {
        point.set(0, 0, 0).addScaledVector(corners[0], a).addScaledVector(corners[1], b).addScaledVector(corners[2], c);
        const at = locate(point);
        nearest[at] = Math.max(nearest[at] ?? -Infinity, point.dot(view));
      }
    }
    for (let triangle = 0; triangle < triangles; triangle += 1) {
      if (!hidden[triangle]) continue;
      load(triangle);
      point.copy(corners[0]).add(corners[1]).add(corners[2]).divideScalar(3);
      facing.copy(corners[1]).sub(corners[0]).cross(corners[2].sub(corners[0])).normalize();
      if (facing.dot(view) < 0.35) continue;
      if ((nearest[locate(point)] ?? 0) - point.dot(view) < cell * TOLERANCE) hidden[triangle] = 0;
    }
  }
  return hidden;
}
