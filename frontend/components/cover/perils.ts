import type { IconName } from "@/components/shell/icons";

/** The icon for each peril the API knows; anything else falls back to the shield. */
export const PERIL_ICON: Record<string, IconName> = {
  severe_aqi: "aqi",
  cyclone: "cyclone",
  heavy_rain: "rain",
  heatwave: "sun",
  scam: "shield",
};

export const perilIcon = (peril: string): IconName => PERIL_ICON[peril] ?? "shield";

/** Starts (or restarts) a cover request with the chosen peril, keeping anything typed after the first comma. */
export function withPeril(text: string, label: string): string {
  const rest = text.includes(",") ? text.slice(text.indexOf(",") + 1).trim() : "";
  return rest ? `${label} cover, ${rest}` : `${label} cover, `;
}
