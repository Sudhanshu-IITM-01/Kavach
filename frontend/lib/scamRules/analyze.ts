/**
 * Adapter from the MIT-licensed Phrouros scam-detection rules (see ./LICENSE.MIT)
 * to Kavach's CallDetail / RedFlag shapes.
 */
import { maskDeviceSensitive } from "@/lib/scamRules/masking";
import { analyzeMessage, decideVerdict } from "@/lib/scamRules/patterns";
import type { PatternId, RedFlagId } from "@/lib/scamRules/types";
import type { RedFlag, Verdict } from "@/types/api";

const PATTERN_LABEL: Record<PatternId, string> = {
  digital_arrest: "Digital arrest / impersonation",
  kyc_bank_block: "Fake KYC / bank block",
  courier_parcel: "Fake courier / parcel scam",
  investment_trading: "Investment / trading scam",
  job_task: "Fake job / task scam",
  lottery_prize: "Lottery / prize scam",
  sextortion_threat: "Blackmail / sextortion threat",
  relative_in_trouble: "Emergency / impersonated relative",
};

const FLAG_REASON: Record<RedFlagId, string> = {
  claims_police_or_agency: "Caller claims to represent police, CBI, or a government agency.",
  threatens_arrest: "Threatens arrest, warrant, or legal action to create panic.",
  stay_on_video_call: "Pressures the listener to stay on a live call or video call.",
  demands_secrecy: "Tells the listener not to tell family or anyone else.",
  urgent_deadline: "Forces immediate action with an artificial deadline.",
  pay_to_personal_upi_or_account: "Asks for payment to a personal UPI ID or account.",
  kyc_or_account_block_threat: "Threatens immediate bank/SIM/account suspension.",
  suspicious_link: "Includes a suspicious link or external URL.",
  asks_otp_pin_password: "Asks for an OTP, PIN, CVV, or password.",
  asks_remote_access_app: "Asks to install a remote-access or screen-sharing app.",
  asks_money_to_verify: "Asks to send money to verify or unlock an account.",
  parcel_illegal_items: "Claims a parcel contains illegal goods.",
  guaranteed_high_returns: "Promises guaranteed or unusually high returns.",
  pay_to_earn_task: "Requires paying money upfront for a job or task.",
  fee_to_claim_prize: "Asks for a fee or tax to claim a prize.",
  threatens_to_leak_images: "Threatens to leak private images or videos.",
  relative_emergency_money: "Claims a relative is in an emergency needing urgent money.",
  new_number_claims_known_person: "Claims to be someone known calling from a new number.",
};

export interface LocalScamAnalysis {
  verdict: Verdict;
  scam_type: string | null;
  scam_probability: number;
  red_flags: RedFlag[];
  explanation: string;
  transcript: string;
}

export function analyzeCallText(rawText: string): LocalScamAnalysis {
  const text = rawText.trim();
  const masked = maskDeviceSensitive(text);
  const engine = analyzeMessage(text);
  const decision = decideVerdict(text, null, engine);

  const red_flags: RedFlag[] = decision.flags
    .filter((f) => f.text.trim().length > 0)
    .slice(0, 5)
    .map((f) => ({ quote: f.text, reason: FLAG_REASON[f.id] }));

  let verdict: Verdict = "safe";
  if (engine.neverSafeTriggered || engine.pattern !== null || red_flags.length >= 2) {
    verdict = "scam";
  } else if (red_flags.length === 1) {
    verdict = "suspicious";
  }

  const scam_probability =
    verdict === "scam"
      ? engine.neverSafeTriggered && engine.pattern
        ? 0.96
        : engine.neverSafeTriggered
          ? 0.92
          : 0.87
      : verdict === "suspicious"
        ? 0.68
        : 0.06;

  const scam_type = decision.kind === "suspicious" && decision.pattern ? decision.pattern : null;
  const patternName = scam_type ? PATTERN_LABEL[scam_type] : null;
  const maskNote = masked.spans.length > 0 ? ` (${masked.spans.length} sensitive item(s) masked on-device.)` : "";

  const explanation =
    verdict === "scam"
      ? `${patternName ? `Matched ${patternName}. ` : "Clear scam triggers detected. "}Do not share OTPs, PINs, or send money. Hang up and report on 1930 if money was requested.${maskNote}`
      : verdict === "suspicious"
        ? `Suspicious signs detected (${red_flags[0]?.reason ?? "verify carefully"}). Confirm independently with your bank or family before acting.${maskNote}`
        : `No known scam patterns or never-safe triggers were matched. Never share an OTP or PIN even on ordinary calls.${maskNote}`;

  return {
    verdict,
    scam_type,
    scam_probability,
    red_flags,
    explanation,
    transcript: masked.masked,
  };
}
