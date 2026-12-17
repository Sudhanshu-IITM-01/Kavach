/**
 * Real natural-language quote parser and Delhi-NCR pricing engine for local mode.
 * Extracts peril, coverage amount, and weekly income (including Hindi/Hinglish numbers).
 */
import type { PolicyType, RefusalReason, TriggerThreshold } from "@/types/api";

export interface ParsedQuote {
  policyType: PolicyType;
  peril: string;
  coverageAmount: number;
  weeklyIncome: number;
  weeklyPremium: number;
  discountPct: number;
  refusalReason: RefusalReason | null;
  triggerThreshold: TriggerThreshold;
  quoteText: string;
}

const TRIGGERS: Record<string, TriggerThreshold> = {
  severe_aqi: { field: "aqi", threshold: 400, unit: "AQI" },
  heavy_rain: { field: "precipitation_sum", threshold: 65, unit: "mm" },
  heatwave: { field: "temperature_2m_max", threshold: 43, unit: "°C" },
  cyclone: { field: "wind_gusts_10m_max", threshold: 85, unit: "km/h" },
  scam: {},
};

const BASE_RATE_PCT: Record<string, number> = {
  severe_aqi: 1.5,
  heatwave: 1.7,
  heavy_rain: 0.9,
  cyclone: 0.5,
  scam: 0.5,
};

const HINDI_UNITS: Record<string, number> = {
  ek: 1,
  do: 2,
  teen: 3,
  char: 4,
  paanch: 5,
  panch: 5,
  chhah: 6,
  saat: 7,
  aath: 8,
  nau: 9,
  das: 10,
  pandrah: 15,
  bees: 20,
  pachees: 25,
  tees: 30,
  chalis: 40,
  pachas: 50,
  एक: 1,
  दो: 2,
  तीन: 3,
  चार: 4,
  पांच: 5,
  पाँच: 5,
  छह: 6,
  सात: 7,
  आठ: 8,
  नौ: 9,
  दस: 10,
  पंद्रह: 15,
  बीस: 20,
  पच्चीस: 25,
  तीस: 30,
  चालीस: 40,
  पचास: 50,
};

function extractNumbers(raw: string): number[] {
  const text = raw.toLowerCase().replaceAll(",", "");
  const numbers: number[] = [];

  // Match Hindi word magnitudes like "das hazaar", "ek lakh", or Devanagari equivalents.
  for (const [word, val] of Object.entries(HINDI_UNITS)) {
    if (new RegExp(`(?:^|\\s)${word}\\s*(?:hazaar|hazar|हज़ार|हजार)(?:\\s|$)`, "i").test(text)) numbers.push(val * 1000);
    if (new RegExp(`(?:^|\\s)${word}\\s*(?:lakh|लाख)(?:\\s|$)`, "i").test(text)) numbers.push(val * 100_000);
  }

  // Match numeric values like 10000, 10k, 4000.
  for (const m of text.matchAll(/\b(\d+(?:\.\d+)?)\s*(k)?\b/g)) {
    const n = Number(m[1]);
    if (!Number.isFinite(n) || n <= 0) continue;
    const scaled = m[2] ? n * 1000 : n;
    if (scaled >= 100) numbers.push(Math.round(scaled));
  }
  return [...new Set(numbers)];
}

export function detectPeril(raw: string): { policyType: PolicyType; peril: string } {
  const lower = raw.toLowerCase();
  if (lower.includes("scam") || lower.includes("fraud") || lower.includes("thagi") || lower.includes("स्कैम") || lower.includes("ठगी") || lower.includes("धोखाधड़ी")) {
    return { policyType: "scam_loss", peril: "scam" };
  }
  if (lower.includes("rain") || lower.includes("barish") || lower.includes("baarish") || lower.includes("flood") || lower.includes("बारिश") || lower.includes("बरसात") || lower.includes("बाढ़")) {
    return { policyType: "weather", peril: "heavy_rain" };
  }
  if (lower.includes("heat") || lower.includes("garmi") || lower.includes("loo") || lower.includes("temp") || lower.includes("गर्मी") || lower.includes("लू") || lower.includes("हीटवेव")) {
    return { policyType: "weather", peril: "heatwave" };
  }
  if (lower.includes("cyclone") || lower.includes("storm") || lower.includes("wind") || lower.includes("तूफान") || lower.includes("आंधी")) {
    return { policyType: "weather", peril: "cyclone" };
  }
  return { policyType: "weather", peril: "severe_aqi" };
}

export function buildLocalQuote(rawText: string, district: string, safetyScore: number, occupation: string | null): ParsedQuote {
  const { policyType, peril } = detectPeril(rawText);
  const nums = extractNumbers(rawText);

  // Heuristic: if two numbers are given, larger (or first) is cover, smaller (or second) is weekly income.
  let coverageAmount = nums[0] ?? 10000;
  let weeklyIncome = nums[1] ?? Math.max(2500, Math.round(coverageAmount / 2.5));
  if (nums.length >= 2 && nums[1] > nums[0] && !rawText.toLowerCase().includes("earn")) {
    coverageAmount = nums[1];
    weeklyIncome = nums[0];
  }
  if (rawText.toLowerCase().includes("month")) {
    weeklyIncome = Math.max(500, Math.round(weeklyIncome / 4));
  }

  const discountPct = Math.min(20, Math.round(safetyScore * 0.2 * 100) / 100);
  const occLower = (occupation ?? "").toLowerCase();
  const exposed = ["delivery", "rider", "driver", "vendor", "farm", "construct", "mason", "labour", "laborer"].some((k) =>
    occLower.includes(k),
  );
  const occFactor = policyType === "weather" && exposed ? 1.2 : 1.0;
  const basePct = BASE_RATE_PCT[peril] ?? 1.5;
  const rawPremium = (coverageAmount * (basePct / 100) * occFactor) * (1 - discountPct / 100);
  const weeklyPremium = Math.max(20, Math.round(rawPremium));

  let refusalReason: RefusalReason | null = null;
  if (coverageAmount > weeklyIncome * 4) {
    refusalReason = "OVER_INSURED";
  } else if (weeklyPremium > weeklyIncome * 0.25) {
    refusalReason = "UNAFFORDABLE";
  }

  const triggerThreshold = TRIGGERS[peril] ?? {};
  const perilName = peril.replaceAll("_", " ");
  const discountPhrase = discountPct > 0 ? ` after your ${discountPct}% safety discount` : "";
  const triggerPhrase =
    triggerThreshold.threshold !== undefined
      ? ` If ${triggerThreshold.field === "aqi" ? "air quality" : perilName} in ${district} reaches ${triggerThreshold.threshold} ${triggerThreshold.unit} or more, you get ₹${coverageAmount.toLocaleString("en-IN")} automatically.`
      : "";

  const quoteText = refusalReason
    ? `Cannot quote ₹${coverageAmount.toLocaleString("en-IN")} ${perilName} cover on ₹${weeklyIncome.toLocaleString("en-IN")} weekly income (max 4× weekly income).`
    : `Your ₹${coverageAmount.toLocaleString("en-IN")} ${perilName} cover costs ₹${weeklyPremium.toLocaleString("en-IN")} a week${discountPhrase}.${triggerPhrase}`;

  return {
    policyType,
    peril,
    coverageAmount,
    weeklyIncome,
    weeklyPremium,
    discountPct,
    refusalReason,
    triggerThreshold,
    quoteText,
  };
}
