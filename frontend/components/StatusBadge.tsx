import type { PolicyStatus, Verdict, WalletTxType } from "@/types/api";

type Tone = "safe" | "warn" | "danger" | "info" | "muted";
const TONES: Record<Tone, string> = {
  safe: "border-safe-500/30 bg-safe-500/10 text-safe-500",
  warn: "border-warn-500/30 bg-warn-500/10 text-warn-500",
  danger: "border-danger-500/30 bg-danger-500/10 text-danger-500",
  info: "border-info-500/30 bg-info-500/10 text-info-500",
  muted: "border-line-700 bg-ink-850 text-text-500",
};

const DOTS: Record<Tone, string> = {
  safe: "bg-safe-500",
  warn: "bg-warn-500",
  danger: "bg-danger-500",
  info: "bg-info-500",
  muted: "bg-text-500",
};

export const VERDICT_TONE: Record<Verdict, Tone> = { scam: "danger", suspicious: "warn", safe: "safe" };
export const POLICY_TONE: Record<PolicyStatus, Tone> = {
  quoted: "info",
  active: "safe",
  paid: "safe",
  expired: "muted",
  refused: "danger",
};
export const TX_TONE: Record<WalletTxType, Tone> = { topup: "info", premium: "muted", payout: "safe" };

/** Status colour carries meaning only (scam, suspicious, safe, active...). */
export function StatusBadge({ tone, label }: { tone: Tone; label: string }) {
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-display text-xs font-semibold capitalize ${TONES[tone]}`}>
      <span aria-hidden className={`h-1.5 w-1.5 rounded-full ${DOTS[tone]}`} />
      {label}
    </span>
  );
}
