import { RIBBONS, SEA, WAVE_HEIGHT, WAVE_WIDTH, type WaveLayer } from "@/components/auth/waves";

/**
 * The moving dusk sky behind the login and signup card: drifting colour clouds, wind ribbons, a rolling sea of
 * layered waves, rising embers and the dark shore in front. All CSS animation (styles/auth.css), decorative only, and still when the user asks for reduced motion.
 */
export const EMBER_COUNT = 18;

/** Deterministic spread so the server and browser render the same embers: [left %, size px, duration s, delay s]. */
export function emberLayout(count: number = EMBER_COUNT): [number, number, number, number][] {
  return Array.from({ length: count }, (_, i) => {
    const left = (i * 61.8) % 100; // golden-ratio steps spread them evenly without a visible pattern
    const size = 2 + (i % 4);
    const duration = 14 + ((i * 7) % 11);
    const delay = -((i * 3.7) % duration); // negative: already mid-flight on first paint
    return [Math.round(left * 10) / 10, size, duration, Math.round(delay * 10) / 10];
  });
}

// Starts and ends at the same height with flat tangents, so two copies side by side loop without a seam.
/** Two copies of a seamless tile side by side; the CSS slides the pair by half its width, forever. */
function Flow({ layer, kind }: { layer: WaveLayer; kind: "sea" | "ribbon" }) {
  const tile = <svg viewBox={`0 0 ${WAVE_WIDTH} ${WAVE_HEIGHT}`} preserveAspectRatio="none"><path d={layer.path} /></svg>;
  return (
    <div data-wave={kind} className={`auth-${kind} auth-${kind}-${layer.name}`}>
      <div className="auth-flow">{tile}{tile}</div>
    </div>
  );
}

const DUNE = "M0 120 L0 56 C240 56 380 18 720 30 C1060 42 1200 56 1440 56 L1440 120 Z";

export function AuthBackdrop() {
  return (
    <div aria-hidden className="auth-sky pointer-events-none absolute inset-0 overflow-hidden">
      <span className="auth-cloud auth-cloud-ember" />
      <span className="auth-cloud auth-cloud-haze" />
      <span className="auth-cloud auth-cloud-teal" />
      <span className="auth-cloud auth-cloud-glow" />
      {RIBBONS.map((layer) => <Flow key={layer.name} layer={layer} kind="ribbon" />)}
      {SEA.map((layer) => <Flow key={layer.name} layer={layer} kind="sea" />)}
      {emberLayout().map(([left, size, duration, delay], i) => (
        <span
          key={i}
          data-ember
          className="auth-ember"
          style={{ left: `${left}%`, width: size, height: size, animationDuration: `${duration}s`, animationDelay: `${delay}s` }}
        />
      ))}
      <div className="auth-dunes auth-dunes-front">
        <svg viewBox="0 0 1440 120" preserveAspectRatio="none"><path d={DUNE} /></svg>
        <svg viewBox="0 0 1440 120" preserveAspectRatio="none"><path d={DUNE} /></svg>
      </div>
      <span className="auth-sky-grain" />
    </div>
  );
}
