/** The card shown when a Raksha link is shared (Open Graph / Twitter), drawn at build time in the dusk palette.
 *  Colours are read from styles/tokens.css so the brand palette stays defined in one place. */
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { ImageResponse } from "next/og";

import { tokenColour } from "@/lib/tokens";

export const alt = "Kavach: some voices lie. Kavach hears them.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  const css = readFileSync(join(process.cwd(), "styles", "tokens.css"), "utf8");
  const [ink, teal, ember, emberSoft, text, muted] = [
    "color-ink-950", "color-dusk-teal-700", "color-ember-500", "color-ember-300", "color-text-100", "color-haze-400",
  ].map((name) => tokenColour(css, name));
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between",
          padding: "72px 80px", color: text, backgroundColor: ink,
          backgroundImage: `radial-gradient(circle at 85% 110%, ${ember} 0%, transparent 45%), linear-gradient(180deg, ${teal} 0%, ${ink} 70%)`,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 18, fontSize: 34, letterSpacing: 8 }}>
          <div style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: ember }} />
          KAVACH
        </div>
        <div style={{ display: "flex", flexDirection: "column", fontSize: 88, lineHeight: 1.05 }}>
          <span>Some voices lie.</span>
          <span style={{ color: emberSoft, fontStyle: "italic" }}>Kavach hears them.</span>
        </div>
        <div style={{ fontSize: 30, color: muted }}>
          Scam-call checks and weekly weather cover for Indian families, in Hindi and English.
        </div>
      </div>
    ),
    size,
  );
}
