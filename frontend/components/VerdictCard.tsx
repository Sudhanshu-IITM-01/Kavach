import type { CSSProperties } from "react";

import { StatusBadge, VERDICT_TONE } from "@/components/StatusBadge";
import type { Verdict } from "@/types/api";

const WORD: Record<Verdict, string> = { scam: "Scam", suspicious: "Suspicious", safe: "Safe" };
const BORDER: Record<Verdict, string> = {
  scam: "border-danger-500 text-danger-500",
  suspicious: "border-warn-500 text-warn-500",
  safe: "border-safe-500 text-safe-500",
};

const label = (scamType: string | null) => (scamType ? scamType.replaceAll("_", " ").toLowerCase() : null);

/** The big verdict word in pixel type, coloured by meaning, with the scam probability and type. */
export function VerdictCard({
  verdict,
  scamProbability,
  scamType,
}: {
  verdict: Verdict;
  scamProbability: number;
  scamType: string | null;
}) {
  const percent = Math.round(scamProbability * 100);
  return (
    <div data-testid="verdict" className={`verdict-card verdict-${verdict} @container flex items-center gap-6 rounded-3xl border-2 p-6 ${BORDER[verdict]}`}>
      <div className="min-w-0 flex-1">
        {/* Sized to the card so the longest word (SUSPICIOUS) always fits. */}
        <p className="font-display text-[clamp(1.5rem,8cqw,3rem)] font-bold leading-tight">{WORD[verdict]}</p>
        <div className="mt-3 flex flex-wrap items-center gap-3 text-sm text-text-300">
          <StatusBadge tone={VERDICT_TONE[verdict]} label={`${percent}% scam risk`} />
          {verdict !== "safe" && label(scamType) && <span>Looks like: {label(scamType)}</span>}
        </div>
      </div>
      {/* Risk gauge: the ring fills to the scam probability. */}
      <div aria-hidden className="verdict-ring" style={{ "--risk": percent } as CSSProperties}>
        <span className="font-display text-xl text-text-100">{percent}%</span>
      </div>
    </div>
  );
}
