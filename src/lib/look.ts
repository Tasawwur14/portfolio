/** A direction seen from the middle of the room, in radians. Yaw grows to the right, pitch upwards. */
export interface Direction {
  yaw: number;
  pitch: number;
}

/** Vertical field of view of the room's camera, in degrees. */
export const FIELD_OF_VIEW = 55;

const TURN_SECONDS = 0.2;
const FOLLOW_SECONDS = 0.1;
const MAX_PITCH = 1.15;
/** Share of a throw's speed that is left after one second. */
const GLIDE = 0.001;
/** The same while the hand still holds the view, so a pause before letting go ends the throw. */
const GLIDE_HELD = 0.00001;
/** A sculpture starts to gather when the visitor looks this close to it, in radians. */
const REACH = 0.5;
/** Closer than this it is complete. */
const COMPLETE = 0.175;
/** A turn to a chosen sculpture has arrived. */
const ARRIVED = 0.08;
/** How strongly a sculpture draws in a view that was let go close to it. */
const PULL = 0.6;
/** Weaker while the visitor looks around by moving the phone, so the room feels fixed in place. */
const PULL_TILTED = 0.3;
/** How quickly a sculpture gathers, falls apart, and makes way for a chosen one. */
const GATHER_SECONDS = 0.5;
const LEAVE_SECONDS = 0.35;
const SWITCH_SECONDS = 0.16;
const PITCHES = [0, 16, -14, 19, -18, 11, -12, 18, -8, 14];

const wrap = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle));
const clampPitch = (pitch: number) => Math.max(-MAX_PITCH, Math.min(MAX_PITCH, pitch));
const share = (seconds: number, time: number) => 1 - Math.exp(-seconds / time);

/** Spreads sculptures all around the visitor, at different heights. */
export function placeAround(count: number): Direction[] {
  return Array.from({ length: count }, (_, index) => ({
    yaw: (index / count) * Math.PI * 2,
    pitch: ((PITCHES[index % PITCHES.length] ?? 0) * Math.PI) / 180,
  }));
}

/** Where a sculpture appears: 0 to 1 from the top left. It may lie outside, or behind the visitor. */
export interface Spot {
  x: number;
  y: number;
  ahead: boolean;
}

/**
 * Where the visitor looks. Turns to a chosen sculpture, or follows the hand or the phone and stays
 * where it is let go.
 */
export class Look {
  yaw: number;
  pitch: number;
  /** How far the phone is tipped to one side. The room stays level. */
  roll = 0;
  /** How complete the sculpture in view is, from 0 to 1. */
  focus = 0;
  /** The sculpture closest to the centre, in view or not. */
  nearest: number;
  private aimYaw: number;
  private aimPitch: number;
  private speedYaw = 0;
  private speedPitch = 0;
  private target: number | null;
  private held = false;
  private tilted = false;
  private awake = false;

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
    this.nearest = start;
  }

  /** Until now only dust was shown. */
  wake() {
    this.awake = true;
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
    this.aimPitch = clampPitch(this.aimPitch + pitch);
    const time = Math.max(0.008, seconds);
    this.speedYaw += (yaw / time - this.speedYaw) * 0.4;
    this.speedPitch += (pitch / time - this.speedPitch) * 0.4;
  }

  release() {
    this.held = false;
  }

  /** The visitor turned the phone by this much. The view turns with it at once, like a window. */
  tilt(yaw: number, pitch: number, roll: number) {
    this.tilted = true;
    this.roll = roll;
    const before = this.aimPitch;
    this.aimPitch = clampPitch(this.aimPitch + pitch);
    this.aimYaw += yaw;
    this.yaw += yaw;
    this.pitch += this.aimPitch - before;
  }

  /** The phone no longer steers. */
  level() {
    this.tilted = false;
    this.roll = 0;
  }

  /** Moves on by some seconds. Returns the sculpture in view, or null between them. */
  advance(seconds: number, instantly: boolean): number | null {
    const goal = this.target === null ? undefined : this.places[this.target];
    let shown: number | null = null;
    let closeness = 0;
    let { aimYaw: yaw, aimPitch: pitch } = this;
    if (goal && this.target !== null) {
      const ease = instantly ? 1 : share(seconds, TURN_SECONDS);
      yaw = this.aimYaw += wrap(goal.yaw - this.aimYaw) * ease;
      pitch = this.aimPitch += (goal.pitch - this.aimPitch) * ease;
      const distance = this.distanceTo(goal, yaw, pitch);
      this.nearest = this.target;
      if (distance < REACH) shown = this.target;
      closeness = distance < ARRIVED ? 1 : 1 - distance / REACH;
      // From here on the phone may lead the view away again.
      if (this.tilted && distance < ARRIVED / 4) this.target = null;
    } else {
      this.glide(seconds, instantly);
      const { index, distance } = this.findNearest();
      const near = this.places[index];
      this.nearest = index;
      if (distance < REACH) shown = index;
      closeness = Math.min(1, (REACH - distance) / (REACH - COMPLETE));
      const strength = this.tilted ? PULL_TILTED : PULL;
      const pull = this.held || !near ? 0 : strength * Math.max(0, 1 - distance / REACH) ** 2;
      yaw = this.aimYaw + (near ? wrap(near.yaw - this.aimYaw) * pull : 0);
      pitch = this.aimPitch + (near ? (near.pitch - this.aimPitch) * pull : 0);
    }

    // Following the aim instead of jumping to it gives every turn a soft start.
    const follow = instantly ? 1 : share(seconds, goal ? TURN_SECONDS : FOLLOW_SECONDS);
    this.yaw += (yaw - this.yaw) * follow;
    this.pitch += (pitch - this.pitch) * follow;

    const wanted = shown === null || !this.awake ? 0 : Math.max(0, closeness);
    const pace = wanted >= this.focus ? GATHER_SECONDS : goal ? SWITCH_SECONDS : LEAVE_SECONDS;
    this.focus += (wanted - this.focus) * (instantly ? 1 : share(seconds, pace));
    return shown;
  }

  /** A view that is let go while moving carries on for a moment, then stays there. */
  private glide(seconds: number, instantly: boolean) {
    if (!this.held && !instantly) {
      this.aimYaw += this.speedYaw * seconds;
      this.aimPitch = clampPitch(this.aimPitch + this.speedPitch * seconds);
    }
    const left = (this.held ? GLIDE_HELD : GLIDE) ** seconds;
    this.speedYaw *= left;
    this.speedPitch *= left;
  }

  /** Where a sculpture appears on a screen of this shape. */
  locate(index: number, aspect: number): Spot {
    const place = this.places[index] ?? { yaw: 0, pitch: 0 };
    const turn = wrap(place.yaw - this.yaw);
    const right = Math.sin(turn) * Math.cos(place.pitch);
    const forward = Math.cos(turn) * Math.cos(place.pitch);
    const up = Math.sin(place.pitch);
    const depth = forward * Math.cos(this.pitch) + up * Math.sin(this.pitch);
    const height = up * Math.cos(this.pitch) - forward * Math.sin(this.pitch);
    const x = right * Math.cos(this.roll) + height * Math.sin(this.roll);
    const y = height * Math.cos(this.roll) - right * Math.sin(this.roll);
    const reach = Math.tan((FIELD_OF_VIEW * Math.PI) / 360) * 2 * Math.max(0.05, depth);
    return { x: 0.5 + x / reach / aspect, y: 0.5 - y / reach, ahead: depth > 0.05 };
  }

  /** All sculptures, the closest to the centre of the view first. */
  rank(): number[] {
    return this.places
      .map((place, index) => ({ index, distance: this.distanceTo(place, this.yaw, this.pitch) }))
      .sort((a, b) => a.distance - b.distance)
      .map(({ index }) => index);
  }

  private distanceTo(place: Direction, yaw: number, pitch: number) {
    return Math.hypot(wrap(place.yaw - yaw) * Math.cos(pitch), place.pitch - pitch);
  }

  private findNearest(): { index: number; distance: number } {
    let nearest = { index: 0, distance: Infinity };
    this.places.forEach((place, index) => {
      const distance = this.distanceTo(place, this.aimYaw, this.aimPitch);
      if (distance < nearest.distance) nearest = { index, distance };
    });
    return nearest;
  }
}
