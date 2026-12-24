/** Sizes and messages shared by the page and the face tracking worker. */

export const PICTURE = { width: 288, height: 384 } as const;
export const DEPTH = { width: 96, height: 128 } as const;

export interface FrameRequest {
  bitmap: ImageBitmap;
  time: number;
}

export interface FaceFrame {
  /** Four bytes per pixel, mirrored: brightness, how much belongs to the face, how open the light is, unused. */
  picture: Uint8Array<ArrayBuffer>;
  /** One byte per pixel, larger is closer to the camera. */
  depth: Uint8Array<ArrayBuffer>;
  /** Average brightness of the face, 0 to 1. */
  brightness: number;
  /** Radians. Negative when the visitor turns to their left. */
  yaw: number;
}

export type WorkerMessage =
  | { type: 'ready' }
  | { type: 'face'; frame: FaceFrame }
  | { type: 'missing' }
  | { type: 'error'; message: string };
