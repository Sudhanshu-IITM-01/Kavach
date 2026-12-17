/** Width of one wave tile in SVG units; two tiles side by side make the seamless loop. */
export const WAVE_WIDTH = 1440;
/** Tile height in SVG units. */
export const WAVE_HEIGHT = 120;

/**
 * A sine-like wave across one tile: `periods` full waves, each half drawn as a quadratic curve, alternating crest and
 * trough. It starts and ends at the baseline with the same slope, so tiles placed side by side join without a seam.
 * `filled` closes the shape to the tile's bottom (a sea band); otherwise it is just the line (a wind ribbon).
 */
export function wavePath(periods: number, amplitude: number, baseline: number, filled: boolean): string {
  const half = WAVE_WIDTH / (periods * 2);
  const parts = [`M0 ${baseline}`, `Q${half / 2} ${baseline - amplitude * 2} ${half} ${baseline}`];
  for (let x = half * 2; x <= WAVE_WIDTH + 0.001; x += half) parts.push(`T${Math.round(x * 100) / 100} ${baseline}`);
  if (filled) parts.push(`L${WAVE_WIDTH} ${WAVE_HEIGHT} L0 ${WAVE_HEIGHT} Z`);
  return parts.join(" ");
}

export interface WaveLayer {
  name: string;
  path: string;
}

/** The sea, back to front, and the wind ribbons. Colours, sizes and speeds live in styles/auth.css by name. */
export const SEA: WaveLayer[] = [
  { name: "back", path: wavePath(2, 16, 48, true) },
  { name: "mid", path: wavePath(3, 12, 56, true) },
  { name: "front", path: wavePath(4, 9, 64, true) },
];

export const RIBBONS: WaveLayer[] = [
  { name: "a", path: wavePath(2, 22, 60, false) },
  { name: "b", path: wavePath(3, 14, 60, false) },
  { name: "c", path: wavePath(2, 10, 60, false) },
];
