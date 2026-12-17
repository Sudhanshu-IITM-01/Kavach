"use client";

import Link from "next/link";
import { useState } from "react";

import { order } from "@/components/dash/parts";
import { Icon } from "@/components/shell/icons";
import { StatusBadge } from "@/components/StatusBadge";
import { fieldClass, headingClass, labelClass, linkClass, mutedClass, panelClass, primaryButtonClass, secondaryButtonClass } from "@/components/ui";
import { maskDeviceSensitiveFields } from "@/lib/scamRules/masking";
import { decideVerdict } from "@/lib/scamRules/patterns";
import { checkComplaint, type InputError } from "@/lib/scamRules/paymentInput";
import { buildComplaintPacket, formatElapsed, goldenHour } from "@/lib/scamRules/rescue";
import type { PaymentMethod } from "@/lib/scamRules/types";
import { useUiStore } from "@/store/uiStore";

const METHODS: PaymentMethod[] = ["UPI", "IMPS", "NEFT", "RTGS", "Card"];
const BANKS = ["SBI", "HDFC Bank", "ICICI Bank", "Axis Bank", "PhonePe", "Google Pay", "Paytm"] as const;
const TIME_PRESETS = [
  { label: "Just now (5 min)", minutesAgo: 5 },
  { label: "20 min ago", minutesAgo: 20 },
  { label: "45 min ago", minutesAgo: 45 },
  { label: "3 hours ago", minutesAgo: 180 },
] as const;

const INPUT_ERROR_TEXT: Record<InputError, string> = {
  "utr.upi": "UPI / IMPS references are 12 digits (e.g. 432198765432).",
  "utr.neft": "NEFT references are 16 letters/digits.",
  "utr.rtgs": "RTGS references are 22 letters/digits.",
  "utr.other": "Reference must be 6–30 letters or digits.",
  amount: "Enter a whole rupee amount (e.g. 5000).",
  contact: "Enter a 10-digit mobile, UPI ID (name@bank), or 9–18 digit account number.",
};

const RESCUE_STEPS = [
  "Call 1930 immediately (free, 24×7) to trigger a bank hold on the money.",
  "Call your bank or payment app helpline to freeze your account / block your card.",
  "File the full complaint on cybercrime.gov.in using your 1930 acknowledgement ID.",
  "Save screenshots of the chat, call log, payment receipt, and UTR reference.",
] as const;

/** Golden-hour 1930 rescue & NCRP packet builder adapted from Phrouros (MIT License). */
export function RescueScreen() {
  const notify = useUiStore((s) => s.notify);
  const [minutesAgo, setMinutesAgo] = useState(15);
  const [method, setMethod] = useState<PaymentMethod>("UPI");
  const [amount, setAmount] = useState("10000");
  const [utr, setUtr] = useState("");
  const [bankName, setBankName] = useState("SBI");
  const [scammerContact, setScammerContact] = useState("");
  const [messageText, setMessageText] = useState("");
  const [showRaw, setShowRaw] = useState(false);
  const [copied, setCopied] = useState(false);

  const now = new Date();
  const paidAt = new Date(now.getTime() - minutesAgo * 60_000);
  const gh = goldenHour(paidAt, now);

  const checked = checkComplaint({ amount, method, utr, scammerContact });
  const verdict = messageText.trim() ? decideVerdict(messageText.trim(), null) : null;
  const maskedFields = maskDeviceSensitiveFields({
    utr: checked.value?.utr ?? (utr.trim() || null),
    bankName: bankName.trim() || null,
    scammerContact: checked.value?.scammerContact ?? (scammerContact.trim() || null),
    messageText: messageText.trim() || null,
  });

  const packet = buildComplaintPacket(
    {
      amountRupees: checked.value?.amountRupees ?? null,
      paidAt,
      utr: showRaw ? (checked.value?.utr ?? null) : maskedFields.masked.utr,
      bankName: bankName.trim() || null,
      method,
      scammerContact: showRaw ? (checked.value?.scammerContact ?? null) : maskedFields.masked.scammerContact,
    },
    showRaw ? (messageText.trim() || null) : maskedFields.masked.messageText,
    verdict,
  );

  const fullText = [
    `Portal: https://cybercrime.gov.in | Helpline: 1930`,
    `Category: ${packet.category}`,
    `Sub-category: ${packet.subCategory}`,
    ``,
    `Summary:`,
    packet.summary,
    ``,
    `Evidence checklist:`,
    ...packet.evidenceChecklist.map((e) => `- ${e}`),
  ].join("\n");

  async function copyPacket() {
    await navigator.clipboard.writeText(fullText).then(
      () => {
        setCopied(true);
        notify("success", "1930 complaint packet copied.");
        setTimeout(() => setCopied(false), 2500);
      },
      () => notify("error", "Couldn't copy. Select the packet text to copy."),
    );
  }

  const pct = gh.elapsedMinutes === null ? 0 : Math.min(100, Math.round((gh.elapsedMinutes / 60) * 100));
  const stageTone = gh.stage === "call_now" ? "danger" : gh.stage === "still_worth_reporting" ? "warn" : "muted";
  const stageLabel =
    gh.stage === "call_now"
      ? "Golden hour · Call 1930 now"
      : gh.stage === "still_worth_reporting"
        ? "Still worth reporting"
        : "Report anyway";

  return (
    <div className="flex flex-col gap-5">
      <section className="dash-card dash-in dash-command flex flex-col gap-5 p-6 md:p-7" style={order(1)}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-ember-300/35 bg-ember-500/20 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-widest text-ember-300">
                <Icon name="rescue" className="h-3.5 w-3.5" />
                Emergency Cyber-Fraud Rescue
              </span>
              <span className="rounded-full border border-ink-900/20 bg-ink-900/10 px-2.5 py-0.5 text-[11px] font-medium text-ink-900/80">
                Helpline 1930 · cybercrime.gov.in
              </span>
            </div>
            <h2 className="font-display mt-3 text-2xl font-bold text-ink-900 md:text-3xl">
              Already paid a scammer? Act in the first 60 minutes.
            </h2>
          </div>
          <div className="rounded-2xl bg-ink-900 px-3 py-1.5">
            <StatusBadge tone={stageTone} label={stageLabel} />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-ink-900/70">When did you pay?</span>
          {TIME_PRESETS.map((p) => (
            <button
              key={p.label}
              type="button"
              onClick={() => setMinutesAgo(p.minutesAgo)}
              className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                minutesAgo === p.minutesAgo
                  ? "border-ember-500 bg-ember-500 text-ink-900"
                  : "border-ink-900/20 bg-ink-900/10 text-ink-900/85 hover:bg-ink-900/20"
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>

        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between text-xs text-ink-900/75">
            <span>Elapsed: <b className="tabular-nums text-ink-900">{formatElapsed(gh.elapsedMinutes)}</b></span>
            <span>60 min CFCFRMS bank-freeze window</span>
          </div>
          <div className="h-2.5 overflow-hidden rounded-full bg-ink-900/15">
            <div
              className="h-full rounded-full bg-ember-500 transition-all"
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <form onSubmit={(e) => e.preventDefault()} className={`${panelClass} dash-in flex flex-col gap-4 p-6`} style={order(2)}>
          <header>
            <h3 className={headingClass}>1. Payment &amp; UTR details</h3>
            <p className={`${mutedClass} mt-1`}>Validated against NPCI / RBI reference lengths. Sensitive numbers are masked by default.</p>
          </header>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1.5">
              <span className={labelClass}>Method</span>
              <select aria-label="Payment method" className={fieldClass} value={method} onChange={(e) => setMethod(e.target.value as PaymentMethod)}>
                {METHODS.map((m) => (
                  <option key={m} value={m}>{m}</option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1.5">
              <span className={labelClass}>Amount lost (₹)</span>
              <input aria-label="Amount lost" className={fieldClass} value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="e.g. 10000" />
              {checked.errors.amount && <span className="text-xs text-danger-500">{INPUT_ERROR_TEXT[checked.errors.amount]}</span>}
            </label>
          </div>

          <label className="flex flex-col gap-1.5">
            <span className={labelClass}>UTR / Transaction Reference (optional)</span>
            <input aria-label="UTR reference" className={fieldClass} value={utr} onChange={(e) => setUtr(e.target.value)} placeholder={method === "UPI" || method === "IMPS" ? "12-digit RRN (e.g. 432198765432)" : "Transaction reference"} />
            {checked.errors.utr && <span className="text-xs text-danger-500">{INPUT_ERROR_TEXT[checked.errors.utr]}</span>}
          </label>

          <div className="flex flex-col gap-1.5">
            <span className={labelClass}>Bank or payment app</span>
            <div className="flex flex-wrap gap-1.5">
              {BANKS.map((b) => (
                <button key={b} type="button" onClick={() => setBankName(b)} className={`dash-chip ${bankName === b ? "cover-filter-on" : ""}`}>
                  {b}
                </button>
              ))}
            </div>
          </div>

          <label className="flex flex-col gap-1.5">
            <span className={labelClass}>Scammer mobile, UPI ID, or account (optional)</span>
            <input aria-label="Scammer contact" className={fieldClass} value={scammerContact} onChange={(e) => setScammerContact(e.target.value)} placeholder="e.g. fraud@okaxis or 9876543210" />
            {checked.errors.scammerContact && <span className="text-xs text-danger-500">{INPUT_ERROR_TEXT[checked.errors.scammerContact]}</span>}
          </label>

          <label className="flex flex-col gap-1.5">
            <span className={labelClass}>Suspicious message or call notes (optional)</span>
            <textarea aria-label="Scam message" rows={2} className={fieldClass} value={messageText} onChange={(e) => setMessageText(e.target.value)} placeholder="Paste what they told you so Kavach auto-picks the cybercrime sub-category…" />
          </label>
        </form>

        <div className="flex flex-col gap-4">
          <section className={`${panelClass} dash-in flex flex-col gap-3 p-6`} style={order(3)}>
            <h3 className={headingClass}>2. Four steps right now</h3>
            <ol className="flex flex-col gap-3">
              {RESCUE_STEPS.map((step, i) => (
                <li key={i} className="flex items-start gap-3 rounded-2xl border border-line-700/70 bg-ink-850/60 p-3 text-sm text-text-300">
                  <span className="shield-step">{i + 1}</span>
                  <span className="pt-0.5 leading-relaxed">{step}</span>
                </li>
              ))}
            </ol>
          </section>

          <section className={`${panelClass} dash-in flex flex-col gap-3 p-6`} style={order(4)}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className={headingClass}>3. NCRP / 1930 Complaint Packet</h3>
              <button
                type="button"
                onClick={() => setShowRaw((v) => !v)}
                className={secondaryButtonClass}
              >
                {showRaw ? "Show masked PII" : "Show unmasked PII"}
              </button>
            </div>
            <p className="text-xs text-text-500">
              {maskedFields.kinds.length > 0 && !showRaw
                ? `Auto-masked on device: ${maskedFields.kinds.join(", ")}`
                : "Ready to paste into cybercrime.gov.in or read to the 1930 operator."}
            </p>
            <pre className="whitespace-pre-wrap rounded-2xl border border-line-700 bg-obsidian-950 p-4 font-mono text-xs leading-relaxed text-ink-900/90">
              {fullText}
            </pre>
            <div className="flex flex-wrap items-center gap-3">
              <button type="button" onClick={() => void copyPacket()} className={`${primaryButtonClass} w-auto rounded-full px-5`}>
                <span className="inline-flex items-center gap-2">
                  <Icon name={copied ? "check" : "copy"} className="h-4 w-4" />
                  {copied ? "Copied packet" : "Copy 1930 packet"}
                </span>
              </button>
              <Link href="/shield" className={linkClass}>← Back to Scam Shield</Link>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
