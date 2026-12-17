import { AuthBrand } from "@/components/auth/AuthBrand";
import { STRIP_COUNT, stripDelays } from "@/components/auth/liquid";

/**
 * The welcome panel on wide screens. It is cut into horizontal strips that slide across the card, each with its own
 * start delay, so the panel's edge moves as a curved liquid wave. Which side it sits on is pure CSS: the card is a
 * `group/auth`, and the panel moves right when the page inside contains `[data-auth=signup]`. No JavaScript.
 */
export function LiquidPanel() {
  const delays = stripDelays(STRIP_COUNT);
  const height = 100 / STRIP_COUNT;
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 hidden md:block">
      {delays.map((delay, i) => (
        <span
          key={i}
          data-strip
          className="auth-strip absolute left-0 w-1/2 bg-dusk-strip signup-side:translate-x-full"
          style={{
            top: `${i * height}%`,
            height: `calc(${height}% + 1px)`,
            backgroundPosition: `0 ${(i / (STRIP_COUNT - 1)) * 100}%`,
            backgroundSize: `100% ${STRIP_COUNT * 100}%`,
            transitionDelay: `${delay}ms`,
          }}
        />
      ))}
      <AuthBrand side="login" />
      <AuthBrand side="signup" />
    </div>
  );
}
