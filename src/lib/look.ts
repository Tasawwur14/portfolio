/** A direction seen from the middle of the room, in radians. Yaw grows to the right, pitch upwards. */
export interface Direction {
  yaw: number;
  pitch: number;
}

/** Vertical field of view of the room's camera, in degrees. */
export const FIELD_OF_VIEW = 38;

const TURN_SECONDS = 0.2;
const MAX_PITCH = 1.15;
/** Share of a throw's speed that is left after one second. */
const GLIDE = 0.001;
/** The same while the hand still holds the view, so a pause before letting go ends the throw. */
const GLIDE_HELD = 0.00001;
/** A sculpture shows itself when the visitor looks this close to it, in radians. */
const REACH = 0.42;
/** Once shown, it stays until the visitor looks a little further away. */
const REACH_SHOWN = 0.46;
/** How strongly a sculpture draws in a view that was let go close to it. */
const PULL = 0.6;
const PITCHES = [0, 16, -14, 19, -18, 11, -12, 18, -8, 14];

const wrap = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle));

/** Spreads sculptures all around the visitor, at different heights. */
export function placeAround(count: number): Direction[] {
  return Array.from({ length: count }, (_, index) => ({
    yaw: (index / count) * Math.PI * 2,
    pitch: ((PITCHES[index % PITCHES.length] ?? 0) * Math.PI) / 180,
  }));
}

/** Where the visitor looks. Turns to a chosen sculpture, or follows the hand and stays where it is let go. */
export class Look {
  yaw: number;
  pitch: number;
  private aimYaw: number;
  private aimPitch: number;
  private speedYaw = 0;
  private speedPitch = 0;
  private target: number | null;
  private shown: number | null;
  private held = false;

  constructor(
    private readonly places: readonly Direction[],
    start: number,
  ) {
    const { yaw, pitch } = places[start] ?? { yaw: 0, pitch: 0 };
    this.yaw = yaw;
    this.pitch = pitch;
    this.aimYaw = yaw;
    this.aimPitch = pitch;
    this.target = start;
    this.shown = start;
  }

  face(index: number) {
    this.target = index;
    this.held = false;
  }

  grab() {
    this.held = true;
    this.target = null;
    this.speedYaw = 0;
    this.speedPitch = 0;
  }

  /** Turns by a small angle, moved over the given number of seconds. */
  pull(yaw: number, pitch: number, seconds: number) {
    if (!this.held) return;
    this.aimYaw += yaw;
    this.aimPitch = Math.max(-MAX_PITCH, Math.min(MAX_PITCH, this.aimPitch + pitch));
    const time = Math.max(0.008, seconds);
    this.speedYaw += (yaw / time - this.speedYaw) * 0.4;
    this.speedPitch += (pitch / time - this.speedPitch) * 0.4;
  }

  release() {
    this.held = false;
  }

  /** Moves on by some seconds. Returns the sculpture in view, or null between them. */
  advance(seconds: number, instantly: boolean): number | null {
    const ease = instantly ? 1 : 1 - Math.exp(-seconds / TURN_SECONDS);
    const goal = this.target === null ? undefined : this.places[this.target];
    let { aimYaw: yaw, aimPitch: pitch } = this;
    if (goal) {
      yaw = this.aimYaw += wrap(goal.yaw - this.aimYaw) * ease;
      pitch = this.aimPitch += (goal.pitch - this.aimPitch) * ease;
      this.shown = this.target;
    } else {
      this.glide(seconds, instantly);
      const { index, distance } = this.findNearest();
      this.shown = distance < (this.shown === index ? REACH_SHOWN : REACH) ? index : null;
      const near = this.places[index];
      const pull = this.held || !near ? 0 : PULL * Math.max(0, 1 - distance / REACH) ** 2;
      yaw = this.aimYaw + (near ? wrap(near.yaw - this.aimYaw) * pull : 0);
      pitch = this.aimPitch + (near ? (near.pitch - this.aimPitch) * pull : 0);
    }
    // Following the aim instead of jumping to it gives every turn a soft start.
    const follow = instantly ? 1 : 1 - Math.exp(-seconds / (goal ? TURN_SECONDS : TURN_SECONDS / 2));
    this.yaw += (yaw - this.yaw) * follow;
    this.pitch += (pitch - this.pitch) * follow;
    return this.shown;
  }

  /** A view that is let go while moving carries on for a moment, then stays there. */
  private glide(seconds: number, instantly: boolean) {
    if (!this.held && !instantly) {
      this.aimYaw += this.speedYaw * seconds;
      this.aimPitch = Math.max(-MAX_PITCH, Math.min(MAX_PITCH, this.aimPitch + this.speedPitch * seconds));
    }
    const left = (this.held ? GLIDE_HELD : GLIDE) ** seconds;
    this.speedYaw *= left;
    this.speedPitch *= left;
  }

  /** Where a sculpture appears on a screen of this shape: 0 to 1 from the top left, or far outside it. */
  locate(index: number, aspect: number): { x: number; y: number } {
    const place = this.places[index] ?? { yaw: 0, pitch: 0 };
    const turn = wrap(place.yaw - this.yaw);
    const right = Math.sin(turn) * Math.cos(place.pitch);
    const ahead = Math.cos(turn) * Math.cos(place.pitch);
    const up = Math.sin(place.pitch);
    const depth = ahead * Math.cos(this.pitch) + up * Math.sin(this.pitch);
    const height = up * Math.cos(this.pitch) - ahead * Math.sin(this.pitch);
    if (depth < 0.05) return { x: right < 0 ? -9 : 9, y: 0.5 };
    const reach = Math.tan((FIELD_OF_VIEW * Math.PI) / 360);
    return { x: 0.5 + right / depth / reach / aspect / 2, y: 0.5 - height / depth / reach / 2 };
  }

  private findNearest(): { index: number; distance: number } {
    let nearest = { index: 0, distance: Infinity };
    this.places.forEach((place, index) => {
      const distance = Math.hypot(wrap(place.yaw - this.aimYaw) * Math.cos(this.aimPitch), place.pitch - this.aimPitch);
      if (distance < nearest.distance) nearest = { index, distance };
    });
    return nearest;
  }
}
