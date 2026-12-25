/** A place near the sculpture: to its right, above it and in front of it, measured in distances from the visitor. */
type Stop = readonly [right: number, up: number, near: number];

interface Shot {
  /** When the camera sets off, reaches each stop, and is back, in seconds. */
  times: readonly [number, number, number, number];
  stops: readonly [Stop, Stop];
}

export const TOUR_SECONDS = 12;

/** Neighbouring sculptures get different flights. */
const shots: readonly Shot[] = [
  { times: [0, 4.5, 8.5, TOUR_SECONDS], stops: [[0.32, 0.06, 0.55], [0.05, 0.08, 0.22]] },
  { times: [0, 4, 8.5, TOUR_SECONDS], stops: [[0.15, 0.12, 0.7], [0.05, 0.08, 0.22]] },
  { times: [0, 4.2, 8.4, TOUR_SECONDS], stops: [[-0.5, -0.25, 0.55], [0.5, -0.2, 0.55]] },
  { times: [0, 4.5, 8, TOUR_SECONDS], stops: [[0, 0.05, 0.35], [0.35, 0.1, 0.3]] },
];

export const getShot = (index: number): Shot => shots[index % shots.length]!;
