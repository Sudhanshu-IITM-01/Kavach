import {
  BENIGN_CONTEXT_PATTERNS,
  COUNTER_SPEECH_PATTERNS,
  detectIndicDialect,
  HARM_RULES,
  NAIVE_KEYWORDS,
} from "@/lib/moderation/dialects";
import type {
  ModerationInput,
  ModerationResult,
  ModerationVerdict,
  ViolationSpan,
} from "@/lib/moderation/types";
import { maskDeviceSensitive } from "@/lib/scamRules/masking";

const NUKTA_MAP: Record<string, string> = {
  "\u0958": "क",
  "\u0959": "ख",
  "\u095A": "ग",
  "\u095B": "ज",
  "\u095C": "ड",
  "\u095D": "ढ",
  "\u095E": "फ",
  "\u095F": "य",
};

function normalizeIndicText(text: string): string {
  let out = "";
  for (const ch of text) {
    if (ch === "\u093C" || ch === "\u200B" || ch === "\u200C" || ch === "\u200D" || ch === "\uFEFF") continue;
    out += NUKTA_MAP[ch] ?? ch;
  }
  return out;
}

export function maskPii(text: string): string {
  return maskDeviceSensitive(text)
    .masked.replace(/\b[a-zA-Z0-9._-]+@[a-zA-Z]{2,}\b/g, "[HANDLE]")
    .replace(/(?<!\d)(?:\+?91[\s-]?)?[6-9]\d{9}(?!\d)/g, "[PHONE]");
}

const DIALECT_LABELS: Record<Exclude<ModerationInput["dialect"], "auto">, string> = {
  "hi-hinglish": "Hinglish (Code-Mixed)",
  "hi-devanagari": "Hindi (hi-IN)",
  "or-odia": "Odia (or-IN)",
  "mr-marathi": "Marathi (mr-IN)",
  "ta-tanglish": "Tamil / Tanglish",
  "bn-bengali": "Bengali (bn-IN)",
  "pa-punjabi": "Punjabi (pa-IN)",
};

function fmtTime(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  const mm = String(Math.floor(s / 60)).padStart(2, "0");
  const ss = String(s % 60).padStart(2, "0");
  return `${mm}:${ss}`;
}

interface CueSegment {
  startChar: number;
  endChar: number;
  startSec: number;
  endSec: number | null;
}

function parseTimedCues(text: string): CueSegment[] {
  const cues: CueSegment[] = [];
  const cueRx = /\[?(\d{1,2}):(\d{2})(?:\s*[-–]\s*(\d{1,2}):(\d{2}))?\]?/g;
  const matches = [...text.matchAll(cueRx)];
  for (let i = 0; i < matches.length; i++) {
    const m = matches[i];
    const startChar = m.index ?? 0;
    const endChar = i + 1 < matches.length ? (matches[i + 1].index ?? text.length) : text.length;
    const startSec = Number(m[1]) * 60 + Number(m[2]);
    const endSec = m[3] !== undefined && m[4] !== undefined ? Number(m[3]) * 60 + Number(m[4]) : null;
    cues.push({ startChar, endChar, startSec, endSec });
  }
  return cues;
}

export function runKeywordBaseline(text: string): string[] {
  const hits: string[] = [];
  for (const re of NAIVE_KEYWORDS) {
    const rx = new RegExp(re.source, re.flags);
    for (const m of text.matchAll(rx)) {
      const val = m[0]?.trim();
      if (val && !hits.includes(val)) hits.push(val);
    }
  }
  return hits;
}

/**
 * Kavach Problem-6 Context-Aware Indic Moderation Engine.
 * Evaluates Audio, Image (OCR), Video, and Text across 7 Indic language groups,
 * pins [mm:ss - mm:ss] timestamps, and blends optional Qwen LoRA scores.
 */
export function moderateContent(input: ModerationInput): ModerationResult {
  const raw = input.text.trim();
  const normalized = normalizeIndicText(raw);
  const combinedContext = `${input.contextTurns ?? ""} ${normalized}`.trim();
  const dialect = input.dialect === "auto" ? detectIndicDialect(raw) : DIALECT_LABELS[input.dialect];
  const timedCues = parseTimedCues(normalized);
  const timed = input.modality === "audio" || input.modality === "video" || timedCues.length > 0;
  const totalDur = Math.max(10, input.durationSec ?? Math.max(18, Math.ceil(raw.split(/\s+/).length * 0.6)));

  const hasBenignBanterContext = BENIGN_CONTEXT_PATTERNS.some((rx) => rx.test(combinedContext));
  const hasCounterSpeech = COUNTER_SPEECH_PATTERNS.some((rx) => rx.test(raw));

  const spans: ViolationSpan[] = [];
  const contextSignals: string[] = [];
  let maxSeverity = 0;

  if (hasBenignBanterContext) contextSignals.push("Friendly banter / commercial context cue present");
  if (hasCounterSpeech) contextSignals.push("Negation / awareness counter-speech phrasing detected");

  for (const rule of HARM_RULES) {
    for (const pat of rule.patterns) {
      const rx = new RegExp(pat.source, pat.flags);
      for (const m of normalized.matchAll(rx)) {
        const idx = m.index ?? 0;
        const quote = m[0];
        const end = idx + quote.length;

        const localBefore = normalized.slice(Math.max(0, idx - 36), idx);
        const localAfter = normalized.slice(end, Math.min(normalized.length, end + 36));
        const localCounter = COUNTER_SPEECH_PATTERNS.some((c) => c.test(localBefore) || c.test(localAfter));
        const isCommercialSale =
          quote.toLowerCase().includes("sale") &&
          /\b(?:50%|off|discount|shop|store|mega|flash|diwali|clearance)\b/i.test(`${localBefore} ${localAfter}`);

        if (isCommercialSale || (localCounter && rule.category !== "coercive_extortion")) {
          contextSignals.push(`Cleared "${quote}" due to local ${isCommercialSale ? "shopping" : "negation/counter-speech"} context`);
          continue;
        }

        let adjSeverity = rule.severity;
        const explicitHumor = /(?:haha|hehe|lol|lmao|just\s+kidding|jk|mazaak|mazak|मज़ाक|हाहा|[😂🤣😄😆])/iu.test(combinedContext);
        if (hasBenignBanterContext && rule.category === "contextual_abuse") {
          if (explicitHumor) {
            contextSignals.push(`Cleared "${quote}" — explicit humor/banter context`);
            continue;
          }
          adjSeverity = 0.50;
          contextSignals.push(`Flagged "${quote}" as ambiguous (conflicting friendly & aggressive cues → Human escalation)`);
        } else if (hasBenignBanterContext && rule.severity < 0.88) {
          adjSeverity = Math.max(0.45, Number((rule.severity - 0.34).toFixed(2)));
          contextSignals.push(`Marked "${quote}" ambiguous due to conflicting banter cues (Human escalation)`);
        }

        if (spans.some((s) => idx < s.endChar && end > s.startChar)) continue;

        const matchedCue = timedCues.find((c) => idx >= c.startChar && idx < c.endChar);
        const startSec = timed
          ? matchedCue
            ? matchedCue.startSec
            : Math.floor((idx / Math.max(1, normalized.length)) * totalDur)
          : null;
        const endSec =
          timed && startSec !== null
            ? matchedCue?.endSec ?? Math.min(totalDur, startSec + Math.max(3, Math.ceil(quote.length / 8)))
            : null;
        const timestampLabel = startSec !== null && endSec !== null ? `${fmtTime(startSec)} – ${fmtTime(endSec)}` : null;

        spans.push({
          quote,
          category: rule.category,
          severity: adjSeverity,
          reason: rule.reason,
          startChar: idx,
          endChar: end,
          startSec,
          endSec,
          timestampLabel,
        });
        if (adjSeverity > maxSeverity) maxSeverity = adjSeverity;
      }
    }
  }

  let rawScore = spans.length >= 2 ? Math.min(0.99, maxSeverity + 0.05) : maxSeverity;
  if (typeof input.mlScore === "number" && Number.isFinite(input.mlScore)) {
    const clampedMl = Math.min(1, Math.max(0, input.mlScore));
    rawScore = rawScore > 0 ? Math.max(rawScore, Number((0.6 * rawScore + 0.4 * clampedMl).toFixed(2))) : clampedMl;
    contextSignals.push(input.mlReason?.trim() || `Blended Kavach Qwen LoRA score (${Math.round(clampedMl * 100)}%)`);
  }
  const riskScore = Number(rawScore.toFixed(2));

  let verdict: ModerationVerdict = "banter_safe";
  if (riskScore > 0.72) verdict = "violation";
  else if (riskScore >= 0.38) verdict = "ambiguous";

  const escalateToHuman = verdict === "ambiguous" || (verdict === "violation" && hasBenignBanterContext);
  const confidence = verdict === "ambiguous" ? 0.61 : verdict === "violation" ? Math.min(0.98, 0.82 + spans.length * 0.04) : 0.92;

  const kwMatches = runKeywordBaseline(raw);
  const flaggedByKeywords = kwMatches.length > 0;
  const wouldBeFalsePositive = flaggedByKeywords && verdict === "banter_safe";

  const explanation =
    verdict === "violation"
      ? `Confirmed ${spans[0]?.category.replaceAll("_", " ") ?? "policy violation"} (${Math.round(riskScore * 100)}% risk) across ${dialect}. ${spans[0]?.timestampLabel ? `Pinned at [${spans[0].timestampLabel}]. ` : ""}${spans[0]?.reason ?? ""}`
      : verdict === "ambiguous"
        ? `Borderline / conflicting context in ${dialect} (${Math.round(riskScore * 100)}% risk). Routed to Kavach Trust & Safety human moderator queue.`
        : contextSignals.length > 0
          ? `Cleared as benign context / banter in ${dialect}. ${contextSignals[0]}.`
          : `No Indic harm, slur, threat, or coercion detected in ${dialect}.`;

  return {
    verdict,
    riskScore,
    confidence: Number(confidence.toFixed(2)),
    detectedDialect: dialect,
    modality: input.modality,
    maskedTranscript: maskPii(raw),
    spans,
    explanation,
    contextSignals,
    escalateToHuman,
    baselineComparison: {
      flaggedByKeywords,
      matchedKeywords: kwMatches,
      wouldBeFalsePositive,
      summary: wouldBeFalsePositive
        ? `Static keyword filter falsely flagged [${kwMatches.join(", ")}]; Kavach cleared it via context.`
        : flaggedByKeywords
          ? `Both systems flagged, while Kavach added context rationale${spans[0]?.timestampLabel ? ` + [${spans[0].timestampLabel}]` : ""}.`
          : "No keyword triggers matched.",
    },
  };
}
