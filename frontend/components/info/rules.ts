import type { Language } from "@/types/api";

/** GET /info/rules: the configured product rules the Info page explains (backend settings, never hard-coded here). */
export interface Rules {
  safety_score_per_scam: number;
  safety_score_max: number;
  safety_discount_pct_per_point: number;
  safety_discount_max_pct: number;
  max_cover_weeks_of_income: number;
  policy_term_days: number;
  wallet_topup_max: number;
  languages: string[];
}

const LANGUAGE_NAME: Record<string, string> = {
  hi: "Hindi",
  en: "English",
};

/** "hi-IN" → "Hindi"; an unknown code is shown as it is. */
export const languageName = (code: string): string => LANGUAGE_NAME[code.split("-")[0].toLowerCase()] ?? code;

export const familyLanguage = (lang: Language): string => LANGUAGE_NAME[lang];

/** Premium discount for a safety score, as the backend prices it: points × rate, capped. */
export const discountFor = (score: number, rules: Rules): number =>
  Math.min(rules.safety_discount_max_pct, Math.round(score * rules.safety_discount_pct_per_point * 100) / 100);

/** Scams needed to go from `score` to the maximum. */
export const scamsToMax = (score: number, rules: Rules): number =>
  Math.max(0, Math.ceil((rules.safety_score_max - score) / rules.safety_score_per_scam));

/** 5 → "5", 0.2 → "0.2" (no trailing zeros). */
export const num = (n: number): string => String(Math.round(n * 100) / 100);

/** A list in plain words: ["a", "b", "c"] → "a, b and c". */
export function listWords(items: string[], joiner: "and" | "or" = "and"): string {
  if (items.length <= 1) return items.join("");
  return `${items.slice(0, -1).join(", ")} ${joiner} ${items[items.length - 1]}`;
}

/** The languages calls are understood in, as words: "Hindi or English". */
export const heardIn = (rules: Rules): string => listWords(rules.languages.map(languageName), "or");

/** ₹ with Indian digit grouping. */
export const rupeesOf = (amount: number): string => `₹${Math.round(amount).toLocaleString("en-IN")}`;
