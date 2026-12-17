/** Number of horizontal strips the welcome panel is cut into; more strips make the moving edge smoother. */
export const STRIP_COUNT = 32;
/** Longest extra start delay (ms) any strip gets; it shapes how curved the edge is while it travels. */
export const MAX_LAG_MS = 260;

/**
 * Start delay (ms) for each strip of the liquid sweep. The middle strips leave first and the top and bottom ones
 * trail behind, so the moving edge bows outward like a wave; a small tilt keeps it from looking symmetric.
 * Deterministic, so the server and the browser render the same delays.
 */
export function stripDelays(count: number = STRIP_COUNT, maxLag: number = MAX_LAG_MS): number[] {
  if (count < 2) return [0];
  return Array.from({ length: count }, (_, i) => {
    const t = i / (count - 1);
    const bow = 1 - Math.sin(Math.PI * t); // 0 in the middle, 1 at the top and bottom edges
    const tilt = 0.25 * t;
    return Math.round((maxLag * (bow + tilt)) / 1.25);
  });
}
