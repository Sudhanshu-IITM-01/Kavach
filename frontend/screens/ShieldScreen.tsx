"use client";

import Link from "next/link";
import { useState } from "react";

import { AudioRecorder } from "@/components/AudioRecorder";
import { CallResult } from "@/components/CallResult";
import { heardIn } from "@/components/info/rules";
import { useRules } from "@/components/info/useRules";
import { order } from "@/components/dash/parts";
import { PagedList } from "@/components/PagedList";
import { Icon } from "@/components/shell/icons";
import { initials } from "@/components/shell/FamilyRail";
import { MemberPicker } from "@/components/shield/MemberPicker";
import { StatusBadge, VERDICT_TONE } from "@/components/StatusBadge";
import { usePaged } from "@/components/usePaged";
import { fieldClass, mutedClass, primaryButtonClass, shortDate } from "@/components/ui";
import { useServices } from "@/lib/apiContext";
import { useUiStore } from "@/store/uiStore";
import type { CallDetail, CallSummary } from "@/types/api";

const RISK_TEXT = { scam: "text-danger-500", suspicious: "text-warn-500", safe: "text-safe-500" } as const;

const SAMPLE_SCAMS = [
  {
    label: "Digital arrest",
    tag: "Urgency · Threat",
    text: "I am calling from CBI Cyber Cell. Your parcel has illegal items and you are under digital arrest. Stay on video call, do not tell your family, and transfer ₹25,000 to verify.",
  },
  {
    label: "Fake KYC",
    tag: "OTP · Remote App",
    text: "Dear customer, your SBI bank account will be blocked today unless you update KYC. Share the OTP you received or install AnyDesk now.",
  },
  {
    label: "Genuine alert",
    tag: "Safe baseline",
    text: "Your electricity bill of ₹1,240 is ready. Never share your OTP or PIN with anyone; pay only through the official app.",
  },
] as const;

const DETECTED_PATTERNS = ["Digital arrest", "Fake KYC / OTP", "UPI collect", "TRAI / Customs"] as const;

/** Scam Shield: the 3-step voice/text analysis studio, Phrouros rule verdict, 1930 rescue link, and past checks. */
export function ShieldScreen() {
  const { api, useFamily } = useServices();
  const { rules } = useRules();
  const members = useFamily((s) => s.members);
  const refresh = useFamily((s) => s.refresh);
  const notifyError = useUiStore((s) => s.notifyError);
  const history = usePaged<CallSummary>("/calls");
  const [memberId, setMemberId] = useState<number | null>(members[0]?.id ?? null);
  const [mode, setMode] = useState<"audio" | "text">("audio");
  const [audio, setAudio] = useState<Blob | null>(null);
  const [spokenText, setSpokenText] = useState("");
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<CallDetail | null>(null);
  const member = (id: number) => members.find((m) => m.id === id);
  const ready = memberId !== null && (mode === "audio" ? audio !== null : text.trim().length > 0);

  async function analyze() {
    if (!ready || memberId === null) return;
    const form = new FormData();
    form.append("member_id", String(memberId));
    if (mode === "audio" && audio) {
      form.append("audio", audio, audio instanceof File ? audio.name : "recording.wav");
      if (spokenText.trim()) form.append("text", spokenText.trim());
    } else {
      form.append("text", text.trim());
    }
    setBusy(true);
    setResult(null);
    try {
      setResult(await api.postForm<CallDetail>("/calls/analyze", form));
      history.reload();
      await refresh();
    } catch (err) {
      notifyError(err);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-4 lg:grid-cols-[3fr_2fr]">
        <div className="flex flex-col gap-4">
          <section className="dash-card dash-in shield-studio flex flex-col gap-5 p-6" style={order(5)}>
            <header className="flex flex-col gap-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-dusk-teal-500/25 bg-dusk-teal-500/10 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-dusk-teal-700">
                  <Icon name="shield" className="h-3.5 w-3.5" />
                  Kavach Scam AI
                </span>
                <div className="hidden flex-wrap gap-1.5 sm:flex" aria-hidden>
                  {DETECTED_PATTERNS.map((pat) => (
                    <span key={pat} className="rounded-full bg-ink-850 px-2 py-0.5 text-[11px] text-text-500">
                      {pat}
                    </span>
                  ))}
                </div>
              </div>
              <h2 className="font-display text-xl font-semibold text-text-100">Check a call</h2>
              <p className={mutedClass}>
                Put the caller on speaker and record, upload a recording, or paste a suspicious message. Kavach listens for scam signs{rules ? ` in ${heardIn(rules)}` : ""}.
              </p>
            </header>

            <Step n={1} title="Who was called?">
              <MemberPicker members={members} value={memberId} onChange={setMemberId} />
            </Step>

            <Step n={2} title="Let Kavach listen">
              <div className="inline-flex self-start rounded-full border border-line-700 bg-ink-850 p-1">
                {(["audio", "text"] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    aria-pressed={mode === m}
                    onClick={() => setMode(m)}
                    className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition-all ${mode === m ? "bg-ember-500 font-semibold text-ink-900 shadow-xs" : "text-text-300 hover:text-text-100"}`}
                  >
                    {m === "audio" ? "Record / upload" : "Paste message"}
                  </button>
                ))}
              </div>
              {mode === "audio" ? (
                <div className="flex flex-col gap-2">
                  <AudioRecorder large onAudio={setAudio} onTranscript={setSpokenText} disabled={busy} />
                  {spokenText && (
                    <p className="rounded-xl border border-line-700 bg-ink-850 px-3 py-2 text-xs text-text-300">
                      Heard: <span className="font-medium text-text-100">{spokenText}</span>
                    </p>
                  )}
                </div>
              ) : (
                <div className="flex flex-col gap-2.5">
                  <div className="grid gap-2 sm:grid-cols-3">
                    {SAMPLE_SCAMS.map((s) => (
                      <button
                        key={s.label}
                        type="button"
                        onClick={() => setText(s.text)}
                        className={`flex flex-col items-start gap-0.5 rounded-2xl border px-3 py-2 text-left transition-all ${
                          text === s.text
                            ? "border-ember-500 bg-ember-500/8"
                            : "border-line-700 bg-ink-850/70 hover:border-ember-500/45 hover:bg-ink-900"
                        }`}
                      >
                        <span className="text-xs font-semibold text-text-100">{s.label}</span>
                        <span className="text-[11px] text-text-500">{s.tag}</span>
                      </button>
                    ))}
                  </div>
                  <textarea
                    aria-label="Suspicious message or call transcript"
                    rows={3}
                    placeholder="Paste a suspicious SMS, WhatsApp message, or call transcript (Hindi, Hinglish, or English)…"
                    className={fieldClass}
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                    disabled={busy}
                  />
                </div>
              )}
            </Step>

            <Step n={3} title="Get the verdict">
              <button
                type="button"
                className={`${primaryButtonClass} rounded-full py-3`}
                disabled={busy || !ready}
                onClick={() => void analyze()}
              >
                {busy ? (
                  <span className="inline-flex items-center gap-2">
                    <span className="shield-dots" aria-hidden><i /><i /><i /></span>
                    Listening…
                  </span>
                ) : (
                  "Check this call"
                )}
              </button>
            </Step>
          </section>
          {result && <CallResult call={result} />}
        </div>

        <div className="dash-in flex flex-col gap-4" style={order(6)}>
          <section className="dash-card dash-command flex flex-col gap-3 p-5">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-ember-300/35 bg-ember-500/20 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-ember-300">
                1930 Rescue
              </span>
              <Icon name="rescue" className="h-4 w-4 text-ember-300" />
            </div>
            <h2 className="font-display text-lg font-semibold text-ink-900">Already paid a scammer?</h2>
            <p className="text-sm leading-relaxed text-ink-900/80">
              Start the 60-minute golden-hour timer, validate your UPI / UTR reference, and copy a masked complaint packet for 1930 &amp; cybercrime.gov.in.
            </p>
            <div className="flex flex-wrap gap-2">
              <Link href="/rescue" className="dash-cta self-start">Open 1930 Rescue →</Link>
              <Link
                href="/moderate"
                className="rounded-full border border-ink-900/20 bg-ink-900/10 px-4 py-2 text-xs font-semibold text-ink-900 transition-colors hover:bg-ink-900/20"
              >
                Indic Audio / Image / Video Studio
              </Link>
            </div>
          </section>

          <PagedList
            title="Past checks"
            paged={history}
            empty="No calls checked yet."
            render={(c) => {
              const m = member(c.member_id);
              return (
                <Link href={`/shield/${c.id}`} className="shield-row flex items-center gap-3">
                  <span className={`dash-avatar h-9 w-9 text-xs ${m?.role === "elder" ? "dash-avatar-elder" : "dash-avatar-earner"}`}>
                    {initials(m?.name ?? "?")}
                  </span>
                  <span className="flex-1 min-w-0">
                    <span className="block truncate text-sm font-medium text-text-100">{m?.name ?? "Member"}</span>
                    <span className={mutedClass}>{shortDate(c.created_at)}</span>
                  </span>
                  <span className={`font-display text-sm font-semibold tabular-nums ${RISK_TEXT[c.verdict]}`}>
                    {Math.round(c.scam_probability * 100)}%
                  </span>
                  <StatusBadge tone={VERDICT_TONE[c.verdict]} label={c.verdict} />
                </Link>
              );
            }}
          />
        </div>
      </div>
    </div>
  );
}

function Step({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <div className="flex gap-4">
      <span className="shield-step" aria-hidden>{n}</span>
      <div className="flex min-w-0 flex-1 flex-col gap-3">
        <h3 className="text-sm font-semibold text-text-100">{title}</h3>
        {children}
      </div>
    </div>
  );
}
