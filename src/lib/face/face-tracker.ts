import type { FaceFrame, FrameRequest, WorkerMessage } from './protocol';

export type TrackingStatus = 'requesting' | 'preparing' | 'searching' | 'tracking' | 'denied' | 'unavailable' | 'error';

/** A face missed for a moment, by a blink or a blur, keeps its portrait. */
const MISSED_MS = 500;
const FRAME_WIDTH = 384;
const PREPARE_TIMEOUT_MS = 45_000;
/** A busy worker answers late. This stops one lost answer from ending the session. */
const ANSWER_TIMEOUT_MS = 4000;

/** Opens the camera, feeds small frames to the worker and keeps its latest answer. */
export class FaceTracker {
  /** The newest portrait, or null until a face has been found. */
  frame: FaceFrame | null = null;
  /** Goes up by one with every new portrait. */
  version = 0;
  status: TrackingStatus = 'requesting';

  private stream: MediaStream | null = null;
  private worker: Worker | null = null;
  private readonly video = document.createElement('video');
  private animation = 0;
  private timeout = 0;
  private sentAt = 0;
  private sentPicture = -1;
  private seenAt = 0;
  private waiting = false;
  private ready = false;
  private stopped = false;

  constructor(private readonly onStatus: (status: TrackingStatus) => void) {
    this.video.muted = true;
    this.video.playsInline = true;
  }

  async start() {
    if (!navigator.mediaDevices?.getUserMedia || typeof OffscreenCanvas === 'undefined') {
      this.setStatus('unavailable');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 30, max: 30 } },
      });
      if (this.stopped) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      this.stream = stream;
      stream.getVideoTracks()[0]?.addEventListener('ended', () => this.fail('error'));
      this.video.srcObject = stream;
      await this.video.play();
    } catch (error) {
      if (this.stopped) return;
      const name = error instanceof DOMException ? error.name : '';
      this.fail(name === 'NotAllowedError' ? 'denied' : name === 'NotFoundError' ? 'unavailable' : 'error');
      return;
    }
    if (this.stopped) return;
    this.setStatus('preparing');
    this.worker = new Worker(new URL('./face-worker.ts', import.meta.url));
    this.worker.addEventListener('message', (event: MessageEvent<WorkerMessage>) => this.receive(event.data));
    this.worker.addEventListener('error', () => this.fail('error'));
    this.timeout = window.setTimeout(() => !this.ready && this.fail('error'), PREPARE_TIMEOUT_MS);
    this.animation = requestAnimationFrame(this.tick);
  }

  /** Switches the camera off and frees everything. */
  stop() {
    this.stopped = true;
    cancelAnimationFrame(this.animation);
    window.clearTimeout(this.timeout);
    this.stream?.getTracks().forEach((track) => track.stop());
    this.video.srcObject = null;
    this.worker?.terminate();
    this.worker = null;
  }

  private setStatus(status: TrackingStatus) {
    if (this.stopped || status === this.status) return;
    this.status = status;
    this.onStatus(status);
  }

  private fail(status: 'denied' | 'unavailable' | 'error') {
    this.setStatus(status);
    this.stop();
  }

  private receive(message: WorkerMessage) {
    if (message.type === 'ready') {
      this.ready = true;
      this.setStatus('searching');
      return;
    }
    this.waiting = false;
    if (message.type === 'error') {
      console.error('Face tracking stopped:', message.message);
      this.fail('error');
    } else if (message.type === 'face') {
      this.frame = message.frame;
      this.version += 1;
      this.seenAt = performance.now();
      this.setStatus('tracking');
    } else if (performance.now() - this.seenAt > MISSED_MS) {
      this.setStatus('searching');
    }
    // The worker is free again, so the next picture need not wait for the screen.
    if (!this.stopped) this.send();
  }

  private readonly tick = () => {
    if (this.stopped) return;
    this.animation = requestAnimationFrame(this.tick);
    this.send();
  };

  private send() {
    const now = performance.now();
    // Every new camera picture is used once, as soon as the worker is free.
    if (!this.ready || this.video.readyState < 2 || this.video.currentTime === this.sentPicture) return;
    if (this.waiting && now - this.sentAt < ANSWER_TIMEOUT_MS) return;
    this.sentPicture = this.video.currentTime;
    this.sentAt = now;
    this.waiting = true;
    createImageBitmap(this.video, { resizeWidth: FRAME_WIDTH, resizeQuality: 'low' })
      .then((bitmap) => {
        if (!this.worker) return bitmap.close();
        this.worker.postMessage({ bitmap, time: now } satisfies FrameRequest, [bitmap]);
      })
      .catch(() => {
        this.waiting = false;
      });
  }
}
