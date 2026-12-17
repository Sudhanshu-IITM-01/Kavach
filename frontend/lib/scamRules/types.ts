export const PATTERN_IDS = [
  "digital_arrest",
  "kyc_bank_block",
  "courier_parcel",
  "investment_trading",
  "job_task",
  "lottery_prize",
  "sextortion_threat",
  "relative_in_trouble",
] as const;

export type PatternId = (typeof PATTERN_IDS)[number];

export type RedFlagId =
  | "claims_police_or_agency"
  | "threatens_arrest"
  | "stay_on_video_call"
  | "demands_secrecy"
  | "urgent_deadline"
  | "pay_to_personal_upi_or_account"
  | "kyc_or_account_block_threat"
  | "suspicious_link"
  | "asks_otp_pin_password"
  | "asks_remote_access_app"
  | "asks_money_to_verify"
  | "parcel_illegal_items"
  | "guaranteed_high_returns"
  | "pay_to_earn_task"
  | "fee_to_claim_prize"
  | "threatens_to_leak_images"
  | "relative_emergency_money"
  | "new_number_claims_known_person";

export interface RedFlagMatch {
  id: RedFlagId;
  span: [number, number];
  text: string;
}

export interface EngineResult {
  pattern: PatternId | null;
  flags: RedFlagMatch[];
  neverSafeTriggered: boolean;
  score: number;
}

export interface LlmOpinion {
  pattern: PatternId | null;
  flags: RedFlagId[];
}

export type Verdict =
  | {
      kind: "suspicious";
      pattern: PatternId | null;
      flags: RedFlagMatch[];
      confident: boolean;
      neverSafeTriggered: boolean;
    }
  | {
      kind: "no_known_pattern";
      flags: RedFlagMatch[];
      neverSafeTriggered: false;
    };

export type Language = "or" | "en";

export type GoldenHourStage =
  | "call_now"
  | "still_worth_reporting"
  | "report_anyway";

export type PaymentMethod = "UPI" | "NEFT" | "IMPS" | "RTGS" | "Card" | "Other";

export interface Incident {
  amountRupees: number | null;
  paidAt: Date | null;
  utr: string | null;
  bankName: string | null;
  method: PaymentMethod;
  scammerContact: string | null;
}

export interface ReceiptInfo {
  receiptId: string;
  verifyUrl: string;
  verified?: boolean | null;
}

export interface ComplaintPacket {
  category: string;
  subCategory: string;
  summary: string;
  transactions: Array<{
    amount: string;
    time: string;
    reference: string;
    bankName: string;
    method: PaymentMethod;
  }>;
  suspectIds: string[];
  evidenceChecklist: string[];
  receiptFooter: string | null;
  fingerprint?: string;
}
