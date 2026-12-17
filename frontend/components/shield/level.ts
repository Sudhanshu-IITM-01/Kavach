/** How many recent level readings the live meter shows. */
export const LEVEL_BARS = 28;

/** Loudness of one audio chunk, 0–1 (root mean square, scaled up so speech fills the meter). */
export function levelOf(samples: Float32Array): number {
  if (samples.length === 0) return 0;
  let sum = 0;
  for (const s of samples) sum += s * s;
  return Math.min(1, Math.sqrt(sum / samples.length) * 4);
}

/** Appends a reading and keeps only the newest `size`. */
export function pushLevel(levels: number[], level: number, size = LEVEL_BARS): number[] {
  return [...levels, level].slice(-size);
}
