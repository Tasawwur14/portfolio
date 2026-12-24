/** Seconds. Matches the pace measured on the reference. */
export const TYPING = { delay: 0.55, duration: 4.4, hold: 0.7, dissolve: 1.45 } as const;

/** How long the cursor rests on a character, relative to an ordinary letter. */
function weightOf(character: string, index: number): number {
  if (character === '\n') return 7;
  if (character === '.') return 6;
  if (character === ',') return 4;
  if (character === ' ') return 1.8;
  return index % 11 === 10 ? 2.6 : 1;
}

/** For each character, the moment it appears, from 0 to 1 across the whole line. */
export function typingSchedule(text: string): number[] {
  const weights = [...text].map(weightOf);
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  let elapsed = 0;
  return weights.map((weight) => {
    const start = elapsed / total;
    elapsed += weight;
    return start;
  });
}

/** Characters vanish in a scattered order that is the same on every visit. */
export function dissolveOrder(length: number): number[] {
  return Array.from({ length }, (_, index) => {
    const noise = Math.sin((index + 1) * 127.1) * 43758.5453;
    return noise - Math.floor(noise);
  });
}
