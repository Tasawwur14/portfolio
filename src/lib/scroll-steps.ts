/** A pause this long ends a scroll. */
const PAUSE_MS = 220;
/** Smallest distance that counts, in pixels. One slow notch of a mouse wheel is about this much on a Mac. */
const SMALLEST = 4;
/** A new push during the run-out of the last one is only looked for after this time. */
const SETTLE_MS = 500;
/** The run-out has begun once the speed falls to this share of the fastest moment. */
const FADED = 0.5;
/** A new push is this many times faster than the run-out, for a few readings in a row. */
const PUSH = 2.2;
const PUSH_READINGS = 2;
const PUSH_SMALLEST = 12;
/** How much each reading counts towards the average speed. Single readings jump about. */
const BLEND = 0.35;

/**
 * Turns scrolling into single steps. A trackpad keeps sending movement for a second or more after the
 * fingers leave it, so everything up to the next pause or the next clear push counts as one scroll.
 */
export class ScrollSteps {
  private last = -Infinity;
  private steppedAt = -Infinity;
  private direction = 0;
  private travelled = 0;
  private stepped = false;
  private average = 0;
  private fastest = 0;
  private slowest = Infinity;
  private pushes = 0;

  /** Returns 1 or -1 when the visitor should move on, otherwise 0. */
  read(delta: number, time: number): 1 | -1 | 0 {
    if (delta === 0) return 0;
    const paused = time - this.last > PAUSE_MS;
    this.last = time;
    if (this.stepped && (paused || this.isNewPush(delta, time))) this.begin();
    this.follow(Math.abs(delta));
    if (this.stepped) return 0;

    this.travelled += delta;
    if (Math.abs(this.travelled) < SMALLEST) return 0;
    this.stepped = true;
    this.steppedAt = time;
    this.direction = Math.sign(this.travelled);
    return this.direction > 0 ? 1 : -1;
  }

  private begin() {
    this.stepped = false;
    this.travelled = 0;
    this.average = 0;
    this.fastest = 0;
    this.slowest = Infinity;
    this.pushes = 0;
  }

  /** Keeps track of how fast the scroll was at its best, and how slow it has become since. */
  private follow(speed: number) {
    this.average += (speed - this.average) * BLEND;
    if (this.average > this.fastest) {
      this.fastest = this.average;
      this.slowest = Infinity;
    } else if (this.average <= this.fastest * FADED) {
      this.slowest = Math.min(this.slowest, this.average);
    }
  }

  /** Whether the visitor scrolls again, or the other way, before the last scroll has run out. */
  private isNewPush(delta: number, time: number): boolean {
    if (time - this.steppedAt < SETTLE_MS) return false;
    const speed = Math.abs(delta);
    const turned = Math.sign(delta) !== this.direction && speed >= SMALLEST;
    const faster = speed >= PUSH_SMALLEST && speed > this.slowest * PUSH;
    this.pushes = turned || faster ? this.pushes + 1 : 0;
    return this.pushes >= PUSH_READINGS;
  }
}
