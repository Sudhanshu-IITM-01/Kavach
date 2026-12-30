export type Modality = "audio" | "image" | "video" | "text";

export type DialectId =
  | "hi-hinglish"
  | "hi-devanagari"
  | "or-odia"
  | "mr-marathi"
  | "ta-tanglish"
  | "bn-bengali"
  | "pa-punjabi"
  | "auto";

export type HarmCategory =
  | "hate_speech"
  | "contextual_abuse"
  | "regional_slur"
  | "harassment_threat"
  | "coercive_extortion";

export type ModerationVerdict = "violation" | "ambiguous" | "banter_safe";

export interface ModerationInput {
  modality: Modality;
  dialect: DialectId;
  text: string;
  contextTurns?: string;
  durationSec?: number;
  mediaName?: string;
  mlScore?: number;
  mlReason?: string;
}

export interface ViolationSpan {
  quote: string;
  category: HarmCategory;
  severity: number;
  reason: string;
  startChar: number;
  endChar: number;
  startSec: number | null;
  endSec: number | null;
  timestampLabel: string | null;
}

export interface KeywordBaselineComparison {
  flaggedByKeywords: boolean;
  matchedKeywords: string[];
  wouldBeFalsePositive: boolean;
  summary: string;
}

export interface ModerationResult {
  verdict: ModerationVerdict;
  riskScore: number;
  confidence: number;
  detectedDialect: string;
  modality: Modality;
  maskedTranscript: string;
  spans: ViolationSpan[];
  explanation: string;
  contextSignals: string[];
  escalateToHuman: boolean;
  escalationId?: string;
  baselineComparison: KeywordBaselineComparison;
}

export type EscalationStatus = "pending_review" | "confirmed_violation" | "overridden_benign";

export interface EscalationItem {
  id: string;
  createdAt: string;
  modality: Modality;
  dialect: string;
  maskedTranscript: string;
  riskScore: number;
  verdict: ModerationVerdict;
  timestamps: string[];
  explanation: string;
  status: EscalationStatus;
  reviewerNote: string | null;
}

export interface BenchmarkCaseResult {
  id: string;
  modality: Modality;
  dialect: string;
  label: "violation" | "banter_safe";
  text: string;
  contextTurns?: string;
  kavachVerdict: ModerationVerdict;
  kavachCorrect: boolean;
  keywordFlagged: boolean;
  keywordCorrect: boolean;
  note: string;
}

export interface DialectMetricSummary {
  dialect: string;
  total: number;
  kavachAccuracyPct: number;
  kavachFprPct: number;
  keywordBaselineFprPct: number;
}

export interface BenchmarkReport {
  totalCases: number;
  kavachAccuracyPct: number;
  kavachMacroF1Pct: number;
  kavachFprPct: number;
  keywordBaselineAccuracyPct: number;
  keywordBaselineMacroF1Pct: number;
  keywordBaselineFprPct: number;
  falsePositivesPrevented: number;
  dialectBreakdown: DialectMetricSummary[];
  cases: BenchmarkCaseResult[];
}
