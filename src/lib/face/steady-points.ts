import type { Point } from './depth-map';

/** Cutoffs in hertz. A still face is smoothed strongly, a moving one hardly at all, so it never lags behind. */
const CALM = 1.1;
const SHARED_GAIN = 16;
const OWN_GAIN = 5;
const SPEED_CUTOFF = 2;

const share = (cutoff: number, seconds: number) => 1 - Math.exp(-2 * Math.PI * cutoff * seconds);

/**
 * Takes the tremble out of tracked face points. The whole face shares one speed, so it moves as a
 * piece, and lips or eyelids that move on their own are let through as well.
 */
export class SteadyPoints {
  private points: Point[] = [];
  private speeds: { x: number; y: number }[] = [];

  reset() {
    this.points = [];
    this.speeds = [];
  }

  update(raw: readonly Point[], seconds: number): Point[] {
    if (this.points.length !== raw.length || seconds <= 0) {
      this.points = raw.map(({ x, y, z }) => ({ x, y, z }));
      this.speeds = raw.map(() => ({ x: 0, y: 0 }));
      return this.points;
    }
    const follow = share(SPEED_CUTOFF, seconds);
    let sumX = 0;
    let sumY = 0;
    this.speeds = this.speeds.map((speed, index) => {
      const now = raw[index]!;
      const before = this.points[index]!;
      const next = {
        x: speed.x + ((now.x - before.x) / seconds - speed.x) * follow,
        y: speed.y + ((now.y - before.y) / seconds - speed.y) * follow,
      };
      sumX += next.x;
      sumY += next.y;
      return next;
    });
    const meanX = sumX / raw.length;
    const meanY = sumY / raw.length;
    const shared = Math.hypot(meanX, meanY) * SHARED_GAIN;
    this.points = this.points.map((before, index) => {
      const now = raw[index]!;
      const speed = this.speeds[index]!;
      const own = Math.hypot(speed.x - meanX, speed.y - meanY) * OWN_GAIN;
      const step = share(CALM + shared + own, seconds);
      return {
        x: before.x + (now.x - before.x) * step,
        y: before.y + (now.y - before.y) * step,
        z: before.z + (now.z - before.z) * step,
      };
    });
    return this.points;
  }
}
