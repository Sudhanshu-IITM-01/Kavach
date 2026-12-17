import { describe, expect, it } from "vitest";

import { analyzeCallText } from "@/lib/scamRules/analyze";
import { checkComplaint } from "@/lib/scamRules/paymentInput";
import { buildLocalQuote } from "@/lib/scamRules/quoteParser";
import { buildComplaintPacket, goldenHour } from "@/lib/scamRules/rescue";

describe("analyzeCallText (MIT Phrouros rules)", () => {
  it("flags digital arrest scams with exact quotes and masks PII", () => {
    const res = analyzeCallText(
      "I am calling from CBI Cyber Cell. You are under digital arrest. Stay on video call, do not tell your family, and pay to scammer@okaxis or 9876543210.",
    );
    expect(res.verdict).toBe("scam");
    expect(res.scam_type).toBe("digital_arrest");
    expect(res.red_flags.length).toBeGreaterThanOrEqual(2);
    expect(res.transcript).toContain("[UPI_ID]");
    expect(res.transcript).toContain("[REDACTED_NUMBER]");
  });

  it("flags fake KYC and OTP requests", () => {
    const res = analyzeCallText("Your bank account will be blocked today. Share the OTP you received.");
    expect(res.verdict).toBe("scam");
    expect(res.scam_probability).toBeGreaterThan(0.85);
  });

  it("does not false-flag a genuine bank advisory saying never share OTP", () => {
    const res = analyzeCallText("Your bill is ready. Never share your OTP or PIN with anyone.");
    expect(res.verdict).toBe("safe");
    expect(res.red_flags).toEqual([]);
  });

  it("validates UPI references, golden-hour stage, and builds NCRP packet", () => {
    const now = new Date("2026-12-17T03:00:00Z");
    const paidAt = new Date("2026-12-17T02:40:00Z");
    expect(goldenHour(paidAt, now)).toEqual({ elapsedMinutes: 20, stage: "call_now" });

    const bad = checkComplaint({ amount: "5000", method: "UPI", utr: "123", scammerContact: "9876543210" });
    expect(bad.errors.utr).toBe("utr.upi");

    const good = checkComplaint({ amount: "5000", method: "UPI", utr: "432198765432", scammerContact: "fraud@okaxis" });
    expect(good.value?.utr).toBe("432198765432");

    const packet = buildComplaintPacket(
      { amountRupees: 5000, paidAt, utr: "[REDACTED_NUMBER]", bankName: "SBI", method: "UPI", scammerContact: "[UPI_ID]" },
      "Digital arrest scam",
      null,
    );
    expect(packet.category).toBe("Financial Fraud");
    expect(packet.summary).toContain("[REDACTED_NUMBER]");
  });

  it("parses cover quotes in English and Hinglish and enforces over-insured rule", () => {
    const ok = buildLocalQuote("10000 heatwave cover, I earn 4000 a week", "New Delhi", 25, "Delivery partner");
    expect(ok.peril).toBe("heatwave");
    expect(ok.coverageAmount).toBe(10000);
    expect(ok.weeklyIncome).toBe(4000);
    expect(ok.refusalReason).toBeNull();
    expect(ok.discountPct).toBe(5);

    const refused = buildLocalQuote("das hazaar aqi cover, earn 1000", "New Delhi", 0, null);
    expect(refused.peril).toBe("severe_aqi");
    expect(refused.coverageAmount).toBe(10000);
    expect(refused.refusalReason).toBe("OVER_INSURED");

    const hindi = buildLocalQuote("दस हज़ार गर्मी कवर, कमाई चार हज़ार", "New Delhi", 25, null);
    expect(hindi.peril).toBe("heatwave");
    expect(hindi.coverageAmount).toBe(10000);
    expect(hindi.weeklyIncome).toBe(4000);
    expect(hindi.refusalReason).toBeNull();
  });

  it("correctly classifies Gnani STT transcripts from demo Hindi and English call clips", () => {
    const hiDigital = analyzeCallText(
      "नमस्ते, मैं सीबीआइ दिल्ली क्राइम ब्रांच से इंस्पेक्टर वर्मा बोल रहा हूँ। आपके आधार कार्ड से मनी लॉन्ड्रिंग का केस दर्ज हुआ है और आपके पार्सल में ड्रग्स मिले हैं, आप अभी डिजिटल अरेस्ट में हैं। वीडियो कॉल पर बने रहें, किसी को मत बताइये और तुरंत पचास हज़ार रुपये आरबीआय वेरिफिकेशन खाते में ट्रांसफर कीजिये।",
    );
    expect(hiDigital.verdict).toBe("scam");
    expect(hiDigital.scam_type).toBe("digital_arrest");

    const hiKyc = analyzeCallText(
      "नमस्ते, मैं एसबीआई के केवाईसी विभाग से बोल रहा हूँ, आपका खाता आज बंद हो जाएगा। अभी आपके फोन पर जो ओटीपी आया है वह मुझे तुरंत बताइये और एनीडेस्क ऐप डाउनलोड कीजिये।",
    );
    expect(hiKyc.verdict).toBe("scam");
    expect(hiKyc.scam_type).toBe("kyc_bank_block");

    const enDigital = analyzeCallText(
      "Hello, this is Inspector Sharma calling from C B I cyber cell New Delhi. A parcel in your name has illegal items and a money laundering case is filed. You are under digital arrest, stay on this video call. Do not tell your family and transfer twenty five thousand rupees right now.",
    );
    expect(enDigital.verdict).toBe("scam");
    expect(enDigital.scam_type).toBe("digital_arrest");

    const enSafe = analyzeCallText(
      "Hello this is State Bank New Delhi branch calling as a reminder your fixed deposit matures next week. Remember, we never ask for your oh tee pee pin or password on any phone call",
    );
    expect(enSafe.verdict).toBe("safe");
  });
});
