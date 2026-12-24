/// <reference lib="webworker" />
import { FaceLandmarker, FilesetResolver } from '@mediapipe/tasks-vision';
import { drawDepth, toTriangles, type Crop, type Point } from './depth-map';
import { PICTURE, type FrameRequest, type WorkerMessage } from './protocol';
import { SteadyPoints } from './steady-points';

/**
 * Finds the visitor's face in camera frames, away from the main thread.
 * Every file it needs comes from this site and no picture leaves the browser.
 */
declare const self: DedicatedWorkerGlobalScope;

const ASSETS = `${self.location.origin}/mediapipe`;
const FACE_HOLD_MS = 2400;
/** The picture is this much taller than the face. */
const MARGIN = 1.5;
/** The face fades out over these enlargements of its outline, instead of ending in a hard line. */
const FADE = [1.2, 1.16, 1.12, 1.08, 1.04, 1, 0.97, 0.94] as const;
/** Outer corner, inner corner, upper lid and lower lid of each eye. */
const EYES = [
  [33, 133, 159, 145],
  [263, 362, 386, 374],
] as const;

interface Framing {
  x: number;
  y: number;
  height: number;
}

/** A soft shadow, in picture pixels. */
interface Socket {
  x: number;
  y: number;
  width: number;
  height: number;
}

const post = (message: WorkerMessage, transfer: Transferable[] = []) => self.postMessage(message, transfer);
const easing = (elapsed: number, settle: number) => 1 - Math.exp(-elapsed / settle);

const triangles = toTriangles(FaceLandmarker.FACE_LANDMARKS_TESSELATION);
const outline = FaceLandmarker.FACE_LANDMARKS_FACE_OVAL.map((edge) => edge.start);

const cameraCanvas = new OffscreenCanvas(1, 1);
const cameraContext = cameraCanvas.getContext('2d', { willReadFrequently: true });
const pictureCanvas = new OffscreenCanvas(PICTURE.width, PICTURE.height);
const maskCanvas = new OffscreenCanvas(PICTURE.width, PICTURE.height);
const pictureContext = pictureCanvas.getContext('2d', { willReadFrequently: true });
const maskContext = maskCanvas.getContext('2d', { willReadFrequently: true });

let landmarker: FaceLandmarker | null = null;
let framing: Framing | null = null;
let seenAt = -Infinity;
let yaw = 0;
const steady = new SteadyPoints();

async function prepare() {
  const files = await FilesetResolver.forVisionTasks(`${ASSETS}/wasm`);
  landmarker = await FaceLandmarker.createFromOptions(files, {
    baseOptions: { modelAssetPath: `${ASSETS}/models/face_landmarker.task`, delegate: 'CPU' },
    runningMode: 'VIDEO',
    numFaces: 1,
    minFaceDetectionConfidence: 0.45,
    minFacePresenceConfidence: 0.45,
    minTrackingConfidence: 0.45,
    outputFacialTransformationMatrixes: true,
  });
  post({ type: 'ready' });
}

/** Follows the face smoothly, so the portrait does not shake with every frame. */
function follow(points: readonly Point[], elapsed: number): Framing {
  let left = 1;
  let right = 0;
  let top = 1;
  let bottom = 0;
  for (const point of points) {
    left = Math.min(left, point.x);
    right = Math.max(right, point.x);
    top = Math.min(top, point.y);
    bottom = Math.max(bottom, point.y);
  }
  const tall = bottom - top;
  const wanted = { x: (left + right) / 2, y: (top + bottom) / 2, height: Math.max(0.12, tall) * MARGIN };
  if (!framing) return wanted;
  const move = easing(elapsed, 85);
  const zoom = easing(elapsed, 280);
  return {
    x: framing.x + (wanted.x - framing.x) * move,
    y: framing.y + (wanted.y - framing.y) * move,
    height: framing.height + (wanted.height - framing.height) * zoom,
  };
}

/** Paints the face's outline in layers, so it is solid in the middle and fades towards the edge. */
function drawMask(context: OffscreenCanvasRenderingContext2D, face: readonly Point[]) {
  const { width, height } = PICTURE;
  const middle = { x: 0, y: 0 };
  for (const point of face) {
    middle.x += point.x / face.length;
    middle.y += point.y / face.length;
  }
  context.globalCompositeOperation = 'source-over';
  context.fillStyle = '#000';
  context.fillRect(0, 0, width, height);
  context.globalCompositeOperation = 'lighter';
  const level = Math.ceil(255 / FADE.length);
  context.fillStyle = `rgb(${level} ${level} ${level})`;
  for (const size of FADE) {
    context.beginPath();
    for (const point of face) context.lineTo(middle.x + (point.x - middle.x) * size, middle.y + (point.y - middle.y) * size);
    context.closePath();
    context.fill();
  }
}

/** Where the eyes lie. Shading them from the tracked lids also works behind glasses. */
function findSockets(place: (index: number) => Point): Socket[] {
  return EYES.map(([outer, inner, upper, lower]) => {
    const a = place(outer);
    const b = place(inner);
    const wide = Math.hypot(a.x - b.x, a.y - b.y);
    return { x: (a.x + b.x) / 2, y: (place(upper).y + place(lower).y) / 2, width: wide * 0.78, height: wide * 0.5 };
  });
}

/** 1 in the open, close to 0 in the middle of an eye. */
function openness(x: number, y: number, sockets: readonly Socket[]): number {
  let open = 1;
  for (const socket of sockets) {
    const dx = (x - socket.x) / socket.width;
    const dy = (y - socket.y) / socket.height;
    const distance = dx * dx + dy * dy;
    if (distance < 6) open *= 1 - 0.94 * Math.exp(-(distance ** 1.4));
  }
  return open;
}

function drawPicture(bitmap: ImageBitmap, points: readonly Point[], crop: Crop) {
  if (!pictureContext || !maskContext) throw new Error('This browser cannot draw in the background');
  const { width, height } = PICTURE;
  const place = (index: number): Point => {
    const point = points[index] ?? { x: 0, y: 0, z: 0 };
    return {
      x: (1 - (point.x * bitmap.width - crop.left) / crop.width) * width,
      y: ((point.y * bitmap.height - crop.top) / crop.height) * height,
      z: point.z,
    };
  };

  pictureContext.setTransform(-1, 0, 0, 1, width, 0);
  pictureContext.clearRect(0, 0, width, height);
  pictureContext.drawImage(cameraCanvas, crop.left, crop.top, crop.width, crop.height, 0, 0, width, height);
  drawMask(maskContext, outline.map(place));
  const sockets = findSockets(place);

  const colours = pictureContext.getImageData(0, 0, width, height).data;
  const face = maskContext.getImageData(0, 0, width, height).data;
  const picture = new Uint8Array(width * height * 4);
  let light = 0;
  let count = 0;
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const at = (y * width + x) * 4;
      const inFace = face[at] ?? 0;
      if (inFace === 0) continue;
      const brightness = 0.299 * (colours[at] ?? 0) + 0.587 * (colours[at + 1] ?? 0) + 0.114 * (colours[at + 2] ?? 0);
      if (inFace > 220 && (colours[at + 3] ?? 0) > 0) {
        light += brightness / 255;
        count += 1;
      }
      picture[at] = brightness;
      picture[at + 1] = inFace;
      picture[at + 2] = openness(x, y, sockets) * 255;
    }
  }
  return { picture, brightness: count ? light / count : 0.5, visible: count > 120 };
}

/** Plain pixels save the library a slow round trip through the graphics card. */
function toPixels(bitmap: ImageBitmap) {
  const { width, height } = bitmap;
  if (cameraCanvas.width !== width || cameraCanvas.height !== height) Object.assign(cameraCanvas, { width, height });
  if (!cameraContext) throw new Error('This browser cannot draw in the background');
  cameraContext.drawImage(bitmap, 0, 0);
  return cameraContext.getImageData(0, 0, width, height);
}

function track({ bitmap, time }: FrameRequest) {
  if (!landmarker) return;
  const result = landmarker.detectForVideo(toPixels(bitmap), time);
  const found = result.faceLandmarks[0];
  if (!found) {
    if (time - seenAt > FACE_HOLD_MS) {
      framing = null;
      steady.reset();
    }
    post({ type: 'missing' });
    return;
  }

  const elapsed = Math.min(200, Math.max(0, time - seenAt));
  seenAt = time;
  const points = steady.update(found, elapsed / 1000);
  framing = follow(points, elapsed);
  const matrix = result.facialTransformationMatrixes[0]?.data;
  if (matrix) yaw += (-Math.atan2(matrix[8] ?? 0, matrix[10] ?? 1) - yaw) * easing(elapsed, 120);

  const height = framing.height * bitmap.height;
  const width = (height * PICTURE.width) / PICTURE.height;
  const crop: Crop = {
    left: framing.x * bitmap.width - width / 2,
    top: framing.y * bitmap.height - height / 2,
    width,
    height,
  };
  const { picture, brightness, visible } = drawPicture(bitmap, points, crop);
  if (!visible) {
    post({ type: 'missing' });
    return;
  }
  const depth = drawDepth(points, triangles, crop, bitmap.width, bitmap.height);
  post({ type: 'face', frame: { picture, depth, brightness, yaw } }, [picture.buffer, depth.buffer]);}

self.addEventListener('message', (event: MessageEvent<FrameRequest>) => {
  try {
    track(event.data);
  } catch (error) {
    post({ type: 'error', message: String(error) });
  } finally {
    event.data.bitmap.close();
  }
});

prepare().catch((error: unknown) => post({ type: 'error', message: String(error) }));
