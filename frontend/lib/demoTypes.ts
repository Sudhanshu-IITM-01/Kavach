import type { AuthUser, CallDetail, FamilyWithWallet, Member, Payout, Policy, WalletTx } from "@/types/api";

export interface LocalDbState {
  user: AuthUser;
  family: FamilyWithWallet;
  members: Member[];
  calls: CallDetail[];
  policies: Policy[];
  payouts: Payout[];
  transactions: WalletTx[];
  nextId: number;
  signedIn: boolean;
}

const NOW = "2026-12-16T12:00:00Z";

export function createInitialLocalDb(): LocalDbState {
  return {
    user: {
      id: 1,
      name: "Anjali Verma",
      phone: "+919999999999",
      phone_verified: true,
      family_id: 1,
    },
    family: {
      id: 1,
      name: "Verma Family",
      district: "New Delhi",
      preferred_language: "hi",
      safety_score: 25,
      wallet_balance: 1500,
      created_at: NOW,
    },
    members: [
      { id: 1, family_id: 1, name: "Anjali Verma", role: "earner", phone: "+919999999999", occupation: "Delivery partner", created_at: NOW },
      { id: 2, family_id: 1, name: "Rajesh Verma", role: "elder", phone: "+919888888888", occupation: null, created_at: NOW },
    ],
    calls: [
      {
        id: 1,
        member_id: 2,
        verdict: "scam",
        scam_type: "kyc_bank_block",
        scam_probability: 0.93,
        transcript: "Your account will be blocked today. Just tell me the OTP you received.",
        language: "en",
        red_flags: [
          { quote: "Your account will be blocked today.", reason: "Creates fake urgency to force immediate action." },
          { quote: "Just tell me the OTP you received.", reason: "Asks for a one-time password." },
        ],
        explanation: "Caller impersonated a bank agent and asked for an OTP under threat of account block.",
        audio_file: null,
        warning_audio_file: null,
        created_at: NOW,
      },
      {
        id: 2,
        member_id: 1,
        verdict: "safe",
        scam_type: null,
        scam_probability: 0.08,
        transcript: "Hello, your parcel from the local post office is at the gate.",
        language: "en",
        red_flags: [],
        explanation: "No request for money, OTP, PIN, or remote access app.",
        audio_file: null,
        warning_audio_file: null,
        created_at: NOW,
      },
    ],
    policies: [
      {
        id: 1,
        member_id: 1,
        type: "weather",
        peril: "severe_aqi",
        district: "New Delhi",
        coverage_amount: 10000,
        weekly_premium: 190,
        discount_pct: 5,
        weekly_income: 4000,
        trigger_threshold: { field: "aqi", threshold: 400, unit: "AQI" },
        status: "active",
        refusal_reason: null,
        quote_text: "Your ₹10,000 severe AQI cover costs ₹190 a week after your 5% safety discount. If air quality in New Delhi reaches 400 AQI or more, you get ₹10,000 automatically.",
        audio_file: null,
        activated_at: NOW,
        expires_at: "2026-12-23T12:00:00Z",
        created_at: NOW,
      },
    ],
    payouts: [],
    transactions: [
      { id: 1, type: "topup", amount: 1690, reference_id: null, created_at: NOW },
      { id: 2, type: "premium", amount: -190, reference_id: 1, created_at: NOW },
    ],
    nextId: 10,
    signedIn: true,
  };
}
