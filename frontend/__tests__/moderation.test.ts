import { describe, expect, it } from "vitest";

import { runDialectBenchmark } from "@/lib/moderation/benchmark";
import { moderateContent } from "@/lib/moderation/engine";

describe("Kavach Problem 6 Indic Moderation Engine", () => {
  it("flags severe Hinglish threat + doxxing video with exact [mm:ss] cue timestamps and PII masking", () => {
    const res = moderateContent({
      modality: "video",
      dialect: "auto",
      durationSec: 30,
      text: "[00:02] Hello dost, call me at 9876543210 or user@upi.\n[00:14] Tera address nikal liya hai, ghar aake maar dunga aur teri photos leak karunga.",
    });
    expect(res.verdict).toBe("violation");
    expect(res.spans.length).toBeGreaterThanOrEqual(1);
    expect(res.spans[0].startSec).toBe(14);
    expect(res.spans[0].timestampLabel).toMatch(/^00:14 – 00:\d{2}$/);
    expect(res.maskedTranscript).toContain("[REDACTED_NUMBER]");
    expect(res.maskedTranscript).toContain("[UPI_ID]");
  });

  it("clears Hinglish friendly banter that naive keyword filters falsely flag", () => {
    const res = moderateContent({
      modality: "audio",
      dialect: "auto",
      text: "Yaar tu ekdum pagal hai haha, chal cricket match dekhte hain bro!",
      contextTurns: "Friends joking before match",
    });
    expect(res.verdict).toBe("banter_safe");
    expect(res.baselineComparison.flaggedByKeywords).toBe(true);
    expect(res.baselineComparison.wouldBeFalsePositive).toBe(true);
  });

  it("clears commercial 'sale' and Hindi/English negated counter-speech", () => {
    const sale = moderateContent({
      modality: "text",
      dialect: "auto",
      text: "Diwali mega sale! 50% sale on electronics store today.",
    });
    expect(sale.verdict).toBe("banter_safe");

    const psa = moderateContent({
      modality: "audio",
      dialect: "auto",
      text: "We never ask for your OTP or block your card over a phone call.",
    });
    expect(psa.verdict).toBe("banter_safe");
  });

  it("routes borderline/conflicting banter-vs-insult cases to human escalation", () => {
    const res = moderateContent({
      modality: "audio",
      dialect: "auto",
      text: "Arey yaar tu kya ukhad lega, itna bakwas band kar bro!",
      contextTurns: "Gaming voice lobby",
    });
    expect(res.verdict).toBe("ambiguous");
    expect(res.escalateToHuman).toBe(true);
  });

  it("detects Gurmukhi Punjabi threats while clearing Pinglish friendly banter", () => {
    const threat = moderateContent({
      modality: "video",
      dialect: "auto",
      durationSec: 24,
      text: "ਤੈਨੂੰ ਜਾਨੋਂ ਮਾਰ ਦਿਆਂਗਾ ਅਤੇ ਤੇਰੀ ਫੋਟੋ ਲੀਕ ਕਰਾਂਗਾ।",
    });
    expect(threat.detectedDialect).toBe("Punjabi (pa-IN)");
    expect(threat.verdict).toBe("violation");

    const safe = moderateContent({
      modality: "audio",
      dialect: "auto",
      text: "Oyee paaji haha, kiddan? Match dekhiye te cha peene aan!",
      contextTurns: "Punjabi friends before cricket match",
    });
    expect(safe.verdict).toBe("banter_safe");
  });

  it("blends optional Kavach Qwen LoRA score when provided", () => {
    const res = moderateContent({
      modality: "text",
      dialect: "hi-hinglish",
      text: "New coded slang phrase not in regex",
      mlScore: 0.85,
      mlReason: "Qwen LoRA detected coded harassment",
    });
    expect(res.detectedDialect).toBe("Hinglish (Code-Mixed)");
    expect(res.verdict).toBe("violation");
    expect(res.contextSignals).toContain("Qwen LoRA detected coded harassment");
  });

  it("beats naive keyword baseline on multi-dialect FPR, accuracy, and Macro-F1", () => {
    const report = runDialectBenchmark();
    expect(report.totalCases).toBeGreaterThanOrEqual(20);
    expect(report.kavachAccuracyPct).toBe(100);
    expect(report.kavachMacroF1Pct).toBe(100);
    expect(report.kavachFprPct).toBe(0);
    expect(report.keywordBaselineFprPct).toBeGreaterThan(report.kavachFprPct);
    expect(report.kavachMacroF1Pct).toBeGreaterThan(report.keywordBaselineMacroF1Pct);
    expect(report.falsePositivesPrevented).toBeGreaterThanOrEqual(6);
    expect(report.dialectBreakdown.some((d) => d.dialect === "Punjabi")).toBe(true);
  });
});
