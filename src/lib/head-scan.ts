import { Mesh, Vector3, type BufferGeometry } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

/** Head scan by Lee Perry-Smith, CC BY 3.0. Credited on the plain text page. */
const HEAD_URL = '/models/head.glb';

const COLUMNS = 90;
const ROWS = 60;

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

/**
 * The scan also models the inside of the mouth and the eye sockets. Looking outwards from the
 * middle of the head, this marks every triangle that sits behind the outer skin.
 */
export function findHidden(head: BufferGeometry, centre: Vector3): Uint8Array {
  const position = head.getAttribute('position').array;
  const triangles = position.length / 9;
  const outer = new Float32Array(COLUMNS * ROWS);
  const cell = new Uint16Array(triangles);
  const radius = new Float32Array(triangles);
  const outwards = new Float32Array(triangles);
  const a = new Vector3();
  const b = new Vector3();
  const c = new Vector3();
  const middle = new Vector3();
  for (let triangle = 0; triangle < triangles; triangle += 1) {
    a.fromArray(position, triangle * 9);
    b.fromArray(position, triangle * 9 + 3);
    c.fromArray(position, triangle * 9 + 6);
    middle.copy(a).add(b).add(c).divideScalar(3).sub(centre);
    const length = middle.length();
    middle.divideScalar(length);
    const column = Math.min(COLUMNS - 1, Math.floor(((Math.atan2(middle.z, middle.x) / Math.PI + 1) / 2) * COLUMNS));
    const row = Math.min(ROWS - 1, Math.floor(((middle.y + 1) / 2) * ROWS));
    const index = row * COLUMNS + column;
    cell[triangle] = index;
    radius[triangle] = length;
    outwards[triangle] = b.sub(a).cross(c.sub(a)).normalize().dot(middle);
    outer[index] = Math.max(outer[index] ?? 0, length);
  }
  return Uint8Array.from(radius, (length, triangle) => {
    const gap = (outer[cell[triangle] ?? 0] ?? 0) - length;
    return gap > 0.28 || (gap > 0.04 && (outwards[triangle] ?? 0) < -0.1) ? 1 : 0;
  });
}
