import { Euler, MathUtils, Quaternion, Vector3 } from 'three';

/** Why the phone's motion sensor can't be used. */
export type TiltProblem = 'insecure' | 'blocked' | 'missing';

/** How the phone turned since the last reading. All angles are in radians. */
export interface Turn {
  /** Around the room, to the right. */
  yaw: number;
  /** Upwards. */
  pitch: number;
  /** How far the phone is tipped to one side now. */
  roll: number;
  /** The same turn as seen by the hand: about the screen's own middle lines. Works at every angle, even lying flat. */
  right: number;
  up: number;
  seconds: number;
}

type OnTurn = (turn: Turn) => void;

const FIRST_READING_MS = 1500;
/** Evens out the sensor's noise. */
const SMOOTH_SECONDS = 0.05;
/** A longer gap means the page was asleep. The phone may have turned a lot since, so start afresh. */
const GAP_SECONDS = 0.5;
const MAX_ROLL = 0.7;

const FORWARD = new Vector3(0, 0, 1);
/** The camera looks out of the back of the phone, not out of its top edge. */
const OUT_OF_THE_BACK = new Quaternion(-Math.SQRT1_2, 0, 0, Math.SQRT1_2);

const wrap = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle));

/** iPhones ask the visitor first. Other browsers don't have this function. */
type OrientationEvents = typeof DeviceOrientationEvent & { requestPermission?: () => Promise<'granted' | 'denied'> };

/** Turns the phone into a window: the view follows wherever the visitor points it. */
export class Tilt {
  private readonly smooth = new Quaternion();
  private readonly raw = new Quaternion();
  private readonly change = new Quaternion();
  private readonly euler = new Euler();
  private last: { yaw: number; pitch: number; time: number } | null = null;
  private stopped = false;
  private onFirst: (() => void) | null = null;

  private constructor(private readonly onTurn: OnTurn) {}

  /** Whether this device asks the visitor before it shares its motion. */
  static asks(): boolean {
    return 'DeviceOrientationEvent' in window && (DeviceOrientationEvent as OrientationEvents).requestPermission !== undefined;
  }

  /** Must be called from a tap, because iPhones only ask for permission then. */
  static async start(onTurn: OnTurn): Promise<Tilt | TiltProblem> {
    if (!window.isSecureContext) return 'insecure';
    if (!('DeviceOrientationEvent' in window)) return 'missing';
    const events = DeviceOrientationEvent as OrientationEvents;
    if (events.requestPermission) {
      const answer = await events.requestPermission().catch(() => 'denied' as const);
      if (answer !== 'granted') return 'blocked';
    }
    const tilt = new Tilt(onTurn);
    window.addEventListener('deviceorientation', tilt.read);
    // A computer has the event too, but never sends a reading.
    const works = await new Promise<boolean>((resolve) => {
      const timer = window.setTimeout(() => resolve(false), FIRST_READING_MS);
      tilt.onFirst = () => {
        window.clearTimeout(timer);
        resolve(true);
      };
    });
    if (works) return tilt;
    tilt.stop();
    return 'missing';
  }

  stop() {
    this.stopped = true;
    window.removeEventListener('deviceorientation', this.read);
  }

  private readonly read = ({ alpha, beta, gamma, timeStamp }: DeviceOrientationEvent) => {
    if (this.stopped || alpha === null || beta === null || gamma === null) return;
    this.onFirst?.();
    this.onFirst = null;

    const { degToRad } = MathUtils;
    // The old property is right on every phone. The new one is missing on older iPhones.
    const { orientation: turned } = window as { orientation?: number };
    const screenAngle = turned ?? window.screen.orientation?.angle ?? 0;
    this.raw
      .setFromEuler(this.euler.set(degToRad(beta), degToRad(alpha), -degToRad(gamma), 'YXZ'))
      .multiply(OUT_OF_THE_BACK)
      .multiply(new Quaternion().setFromAxisAngle(FORWARD, -degToRad(screenAngle)));

    const seconds = this.last ? (timeStamp - this.last.time) / 1000 : Infinity;
    const fresh = seconds > GAP_SECONDS;
    this.change.copy(this.smooth).invert();
    if (fresh) this.smooth.copy(this.raw);
    else this.smooth.slerp(this.raw, 1 - Math.exp(-seconds / SMOOTH_SECONDS));

    const { x: pitch, y, z } = this.euler.setFromQuaternion(this.smooth, 'YXZ');
    const yaw = -y;
    if (!fresh && this.last) {
      // Straight down or up, left and right lose their meaning and the readings jump about.
      const certain = MathUtils.smoothstep(Math.cos(pitch), 0.08, 0.3);
      // For a turn this small, twice the quaternion's parts are its angles.
      this.change.multiply(this.smooth);
      const half = Math.sign(this.change.w) * 2;
      this.onTurn({
        yaw: wrap(yaw - this.last.yaw) * certain,
        pitch: pitch - this.last.pitch,
        roll: MathUtils.clamp(z, -MAX_ROLL, MAX_ROLL) * certain,
        right: -this.change.y * half,
        up: this.change.x * half,
        seconds,
      });
    }
    this.last = { yaw, pitch, time: timeStamp };
  };
}
