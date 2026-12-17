export interface ApiErrorBody {
  error: { code: string; message: string; request_id: string | null };
}

export interface Page<T> {
  items: T[];
  page: number;
  page_size: number;
  total: number;
  total_pages: number;
}

export interface HealthStatus {
  status: "ok";
  database: "ok";
}

export type Language = "hi" | "en";

export interface AuthUser {
  id: number;
  name: string;
  phone: string;
  phone_verified: boolean;
  family_id: number | null;
}

export interface Family {
  id: number;
  name: string;
  district: string;
  preferred_language: Language;
  safety_score: number;
  created_at: string;
}

export interface AuthResponse {
  access_token: string;
  token_type: "bearer";
  user: AuthUser;
}

export interface AccessTokenResponse {
  access_token: string;
  token_type: "bearer";
}

export interface MeResponse {
  user: AuthUser;
  family: Family | null;
}

export interface RegisterRequest {
  firebase_id_token: string;
  name: string;
  pin: string;
  family: { name: string; district: string; preferred_language: Language };
}

export interface LoginRequest {
  phone: string;
  pin: string;
}

export type MemberRole = "elder" | "earner";

export interface Member {
  id: number;
  family_id: number;
  name: string;
  role: MemberRole;
  phone: string | null;
  occupation: string | null;
  created_at: string;
}

export interface MemberCreate {
  name: string;
  role: MemberRole;
  phone: string | null;
  occupation: string | null;
}

export interface FamilyWithWallet extends Family {
  wallet_balance: number;
}

export type Verdict = "scam" | "suspicious" | "safe";

export interface RedFlag {
  quote: string;
  reason: string;
}

export interface CallSummary {
  id: number;
  member_id: number;
  verdict: Verdict;
  scam_type: string | null;
  scam_probability: number;
  created_at: string;
}

export interface CallDetail extends CallSummary {
  transcript: string;
  language: string;
  red_flags: RedFlag[];
  explanation: string;
  audio_file: string | null;
  warning_audio_file: string | null;
}

export interface Report {
  id: number;
  call_analysis_id: number;
  complaint_text: string;
  status: "draft" | "filed";
  created_at: string;
}

export type PolicyType = "weather" | "scam_loss";
export type PolicyStatus = "quoted" | "active" | "paid" | "expired" | "refused";
export type RefusalReason =
  | "REGION_NOT_SERVED"
  | "PERIL_NOT_COVERED"
  | "DUPLICATE_ACTIVE_POLICY"
  | "OVER_INSURED"
  | "UNAFFORDABLE"
  | "EVENT_IMMINENT";

export interface TriggerThreshold {
  field?: string;
  threshold?: number;
  unit?: string;
}

export interface Policy {
  id: number;
  member_id: number;
  type: PolicyType;
  peril: string;
  district: string;
  coverage_amount: number;
  weekly_premium: number;
  discount_pct: number;
  weekly_income: number;
  trigger_threshold: TriggerThreshold;
  status: PolicyStatus;
  refusal_reason: RefusalReason | null;
  quote_text: string;
  audio_file: string | null;
  activated_at: string | null;
  expires_at: string | null;
  created_at: string;
}

export interface Payout {
  id: number;
  policy_id: number;
  trigger_event_id: number;
  amount: number;
  audio_file: string | null;
  created_at: string;
}

export type WalletTxType = "premium" | "payout" | "topup";

export interface WalletTx {
  id: number;
  type: WalletTxType;
  amount: number;
  reference_id: number | null;
  created_at: string;
}

export interface Balance {
  family_id: number;
  balance: number;
}

export interface TriggerResult {
  district: string;
  peril: string;
  source: "weatherapi" | "open_meteo" | "simulated";
  value: number | null;
  threshold: number;
  unit: string;
  met: boolean;
  event_id: number | null;
  payouts: Payout[];
}
