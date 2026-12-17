import type { CallSummary, Verdict } from "@/types/api";

export interface RiskBar {
  id: number;
  verdict: Verdict;
  /** Bar height, 0–100: the model's scam probability as a percentage, never below a visible stub. */
  height: number;
  label: string;
}

/** Smallest bar height, so a very safe call still shows as a short pill. */
export const MIN_BAR = 8;

/** Oldest first, left to right, like a timeline. */
export function riskBars(calls: CallSummary[], dayLabel: (iso: string) => string): RiskBar[] {
  return [...calls]
    .sort((a, b) => a.created_at.localeCompare(b.created_at))
    .map((c) => ({
      id: c.id,
      verdict: c.verdict,
      height: Math.max(MIN_BAR, Math.round(c.scam_probability * 100)),
      label: dayLabel(c.created_at),
    }));
}
