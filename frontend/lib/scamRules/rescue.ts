/**
 * Golden-Hour 1930 timer and NCRP complaint packet builder.
 * Adapted from MIT-licensed Phrouros (see ./LICENSE.MIT).
 */
import { NCRP_DATA } from "@/lib/scamRules/ncrpData";
import type {
  ComplaintPacket,
  GoldenHourStage,
  Incident,
  PatternId,
  Verdict,
} from "@/lib/scamRules/types";

const HOUR_MINUTES = 60;
const DAY_MINUTES = 24 * HOUR_MINUTES;
const UNKNOWN = "unknown";

export function goldenHour(
  paidAt: Date | null,
  now: Date,
): { elapsedMinutes: number | null; stage: GoldenHourStage } {
  if (paidAt === null || Number.isNaN(paidAt.getTime())) {
    return { elapsedMinutes: null, stage: "call_now" };
  }
  const elapsedMinutes = Math.max(
    0,
    Math.floor((now.getTime() - paidAt.getTime()) / 60_000),
  );
  const stage: GoldenHourStage =
    elapsedMinutes <= HOUR_MINUTES
      ? "call_now"
      : elapsedMinutes <= DAY_MINUTES
        ? "still_worth_reporting"
        : "report_anyway";
  return { elapsedMinutes, stage };
}

export function formatElapsed(elapsedMinutes: number | null): string {
  if (elapsedMinutes === null) return "--";
  const hours = Math.floor(elapsedMinutes / HOUR_MINUTES);
  const mins = elapsedMinutes % HOUR_MINUTES;
  return hours > 0 ? `${hours} hr ${mins} min` : `${mins} min`;
}

const PATTERN_LABEL: Record<PatternId, string> = {
  digital_arrest: "digital arrest",
  kyc_bank_block: "fake KYC or bank account block",
  courier_parcel: "fake courier parcel",
  investment_trading: "fake investment or trading",
  job_task: "online job or task",
  lottery_prize: "fake lottery or prize",
  sextortion_threat: "sextortion threat",
  relative_in_trouble: "relative in trouble",
};

export function buildComplaintPacket(
  incident: Incident,
  messageText: string | null,
  verdict: Verdict | null,
): ComplaintPacket {
  const amount = incident.amountRupees === null ? UNKNOWN : String(incident.amountRupees);
  const time = incident.paidAt?.toISOString() ?? UNKNOWN;
  const reference = incident.utr ?? UNKNOWN;
  const bankName = incident.bankName ?? UNKNOWN;
  const scammer = incident.scammerContact ?? UNKNOWN;
  const pattern = verdict?.kind === "suspicious" ? verdict.pattern : null;
  const kind = pattern ? `a ${PATTERN_LABEL[pattern]} scam` : "a scam";
  const quoted = messageText ? ` The message received was: "${messageText}"` : "";

  const subCategory = pattern ? NCRP_DATA.subCategoriesUsed[pattern] : NCRP_DATA.subCategoryNoPattern;

  return {
    category: NCRP_DATA.complaintPath.category,
    subCategory,
    summary:
      `I was cheated in ${kind}. I paid rupees ${amount} via ${incident.method} (${bankName}) at ${time}, ` +
      `UTR/reference ${reference}, to ${scammer}.${quoted}`,
    transactions: [{ amount, time, reference, bankName, method: incident.method }],
    suspectIds: incident.scammerContact ? [incident.scammerContact] : [],
    evidenceChecklist: [...NCRP_DATA.evidenceChecklist],
    receiptFooter: null,
  };
}
