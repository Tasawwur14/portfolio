import { site } from '@/content/site';
import styles from './wordmark.module.css';

/** The first name across the full width, switching between a thin italic serif and a heavy sans. */
const PARTS = [
  { text: 'T', face: styles.serif, shift: 0 },
  // Tucked under the T by hand, because Safari doesn't do it by itself. The name would then be too wide.
  { text: 'as', face: styles.serif, shift: -15 },
  { text: 'aw', face: styles.sans, shift: 0 },
  { text: 'wu', face: styles.serif, shift: 0 },
  { text: 'r', face: styles.sans, shift: 0 },
] as const;

/** Measured from the two fonts at 200 units: capital height above a baseline at 150. */
const BOX = { x: 14, y: 0, width: 846, height: 150 } as const;

export function Wordmark() {
  return (
    <h1 className={styles.wordmark}>
      <span className="visually-hidden">{site.name}</span>
      <svg viewBox={`${BOX.x} ${BOX.y} ${BOX.width} ${BOX.height}`} aria-hidden="true">
        <text x="0" y="150" fontSize="200">
          {PARTS.map((part) => (
            <tspan key={part.text} className={part.face} dx={part.shift}>
              {part.text}
            </tspan>
          ))}
        </text>
      </svg>
    </h1>
  );
}
