/** Reads one colour from styles/tokens.css text, for places that cannot use CSS variables (the share card image). */
export function tokenColour(css: string, name: string): string {
  const match = css.match(new RegExp(`--${name}:\\s*([^;]+);`));
  if (!match) throw new Error(`styles/tokens.css has no --${name}`);
  return match[1].trim();
}
