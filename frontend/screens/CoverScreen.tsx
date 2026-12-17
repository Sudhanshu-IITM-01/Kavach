"use client";

import Link from "next/link";
import { useRef, useState, type ReactNode } from "react";

import { AudioRecorder } from "@/components/AudioRecorder";
import { perilIcon, withPeril } from "@/components/cover/perils";
import { order } from "@/components/dash/parts";
import { DemoPanel } from "@/components/DemoPanel";
import { PagedList } from "@/components/PagedList";
import { Icon } from "@/components/shell/icons";
import { MemberPicker } from "@/components/shield/MemberPicker";
import { PERIL_LABEL, QuoteCard } from "@/components/QuoteCard";
import { POLICY_TONE, StatusBadge } from "@/components/StatusBadge";
import { usePaged } from "@/components/usePaged";
import { fieldClass, linkClass, mutedClass, primaryButtonClass, rupees } from "@/components/ui";
import { ApiError } from "@/lib/apiClient";
import { useServices } from "@/lib/apiContext";
import { useUiStore } from "@/store/uiStore";
import type { Policy, PolicyStatus } from "@/types/api";

const STATUSES: PolicyStatus[] = ["quoted", "active", "paid", "expired", "refused"];
const PERIL_CHIPS = ["severe_aqi", "heatwave", "heavy_rain", "scam"] as const;
const PERIL_TRIGGER_HINT: Record<(typeof PERIL_CHIPS)[number], string> = {
  severe_aqi: "≥ 400 AQI",
  heatwave: "≥ 43 °C",
  heavy_rain: "≥ 64.5 mm",
  scam: "Call shield",
};
const QUICK_QUOTES = [
  { label: "₹10k AQI cover", prompt: "10000 severe aqi cover, I earn 4000 a week" },
  { label: "₹15k Heatwave", prompt: "15000 heatwave cover, I earn 5000 a week" },
  { label: "₹8k Heavy rain", prompt: "8000 heavy rain cover, I earn 3500 a week" },
] as const;

/** Cover: 3-step parametric quote studio, quick templates, quote payment card, policy filter list, and live weather lab. */
export function CoverScreen() {
  const { api, useFamily } = useServices();
  const family = useFamily((s) => s.family);
  const members = useFamily((s) => s.members);
  const refresh = useFamily((s) => s.refresh);
  const notify = useUiStore((s) => s.notify);
  const notifyError = useUiStore((s) => s.notifyError);
  const [memberId, setMemberId] = useState<number | null>(members[0]?.id ?? null);
  const [mode, setMode] = useState<"text" | "voice">("text");
  const [text, setText] = useState("");
  const [audio, setAudio] = useState<Blob | null>(null);
  const [spokenText, setSpokenText] = useState("");
  const [busy, setBusy] = useState(false);
  const [quote, setQuote] = useState<Policy | null>(null);
  const [lowBalance, setLowBalance] = useState(false);
  const [status, setStatus] = useState<PolicyStatus | "">("");
  const request = useRef<HTMLTextAreaElement>(null);
  const policies = usePaged<Policy>("/policies", status ? `status=${status}` : "");
  const changed = () => policies.reload();

  const ready = memberId !== null && (mode === "text" ? text.trim().length > 0 : audio !== null);

  async function askQuote() {
    if (!ready || memberId === null) return;
    const form = new FormData();
    form.append("member_id", String(memberId));
    if (mode === "text") form.append("text", text.trim());
    else if (audio) {
      form.append("audio", audio, audio instanceof File ? audio.name : "request.wav");
      if (spokenText.trim()) form.append("text", spokenText.trim());
    }
    setBusy(true);
    setQuote(null);
    setLowBalance(false);
    try {
      setQuote(await api.postForm<Policy>("/policies/quote", form));
      changed();
    } catch (err) {
      notifyError(err);
    } finally {
      setBusy(false);
    }
  }

  async function activate(policy: Policy) {
    setBusy(true);
    try {
      setQuote(await api.post<Policy>(`/policies/${policy.id}/activate`));
      notify("success", `Cover active. ${rupees(policy.weekly_premium)} paid from the wallet.`);
      changed();
      await refresh();
    } catch (err) {
      if (err instanceof ApiError && err.code === "INSUFFICIENT_WALLET_BALANCE") setLowBalance(true);
      notifyError(err);
    } finally {
      setBusy(false);
    }
  }

  async function onPaid() {
    changed();
    try {
      if (quote) {
        try {
          setQuote(await api.get<Policy>(`/policies/${quote.id}`));
        } catch (err) {
          if (err instanceof ApiError && err.status === 404) setQuote(null);
          else throw err;
        }
      }
      await refresh();
    } catch (err) {
      notifyError(err);
    }
  }

  function pickPeril(peril: string) {
    setMode("text");
    setText((t) => withPeril(t, PERIL_LABEL[peril]));
    requestAnimationFrame(() => request.current?.focus());
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-4 lg:grid-cols-[3fr_2fr]">
        <div className="flex flex-col gap-4">
          <section className="dash-card dash-in shield-studio flex flex-col gap-5 p-6" style={order(5)}>
            <header className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-ember-500/25 bg-ember-500/10 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-ember-600">
                  <Icon name="cover" className="h-3.5 w-3.5" />
                  Parametric 7-Day Shield
                </span>
                {family?.district && (
                  <span className="text-xs font-medium text-text-500">{family.district}</span>
                )}
              </div>
              <h2 className="font-display text-xl font-semibold text-text-100">Get cover</h2>
              <p className={mutedClass}>
                Weather cover pays out by itself when the reading is hit in your district. Ask in your own words, by voice or text.
              </p>
            </header>

            <Step n={1} title="Who is it for?">
              <MemberPicker members={members} value={memberId} onChange={setMemberId} />
            </Step>

            <Step n={2} title="What should it cover?">
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {PERIL_CHIPS.map((p) => {
                  const active = text.toLowerCase().includes(PERIL_LABEL[p].toLowerCase());
                  return (
                    <button
                      key={p}
                      type="button"
                      aria-label={PERIL_LABEL[p]}
                      onClick={() => pickPeril(p)}
                      className={`flex items-center gap-2.5 rounded-2xl border p-2.5 text-left transition-all ${
                        active
                          ? "border-ember-500 bg-ember-500/10 shadow-xs"
                          : "border-line-700 bg-ink-900 hover:border-ember-500/45 hover:bg-ink-850"
                      }`}
                    >
                      <span className="quote-peril h-8 w-8 flex-none"><Icon name={perilIcon(p)} className="h-4 w-4" /></span>
                      <span aria-hidden="true" className="min-w-0">
                        <span className="block truncate text-xs font-semibold text-text-100">{PERIL_LABEL[p]}</span>
                        <span className="block truncate text-[11px] text-text-500">{PERIL_TRIGGER_HINT[p]}</span>
                      </span>
                    </button>
                  );
                })}
              </div>

              <div role="tablist" aria-label="How to ask" className="inline-flex w-fit gap-1 rounded-full border border-line-700 bg-ink-850 p-1">
                {(["text", "voice"] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    role="tab"
                    aria-selected={mode === m}
                    onClick={() => setMode(m)}
                    className={`rounded-full px-4 py-1.5 text-xs font-medium transition-all ${
                      mode === m ? "bg-ember-500 font-semibold text-ink-900 shadow-xs" : "text-text-300 hover:text-text-100"
                    }`}
                  >
                    {m === "text" ? "Type" : "Speak"}
                  </button>
                ))}
              </div>

              {mode === "text" ? (
                <div className="flex flex-col gap-2">
                  <div className="flex flex-wrap gap-1.5">
                    {QUICK_QUOTES.map((q) => (
                      <button
                        key={q.label}
                        type="button"
                        onClick={() => setText(q.prompt)}
                        className="dash-chip"
                      >
                        {q.label}
                      </button>
                    ))}
                  </div>
                  <label className="flex flex-col gap-1.5">
                    <span className="sr-only">Your request</span>
                    <textarea
                      ref={request}
                      className={`${fieldClass} min-h-24`}
                      aria-label="Your request"
                      placeholder="e.g. 10000 heatwave cover, I earn 4000 a week"
                      value={text}
                      onChange={(e) => setText(e.target.value)}
                    />
                    <span className="text-xs text-text-500">Say the risk, the cover amount and the weekly income (English or Hinglish).</span>
                  </label>
                </div>
              ) : (
                <div className="flex flex-col gap-2">
                  <AudioRecorder large onAudio={setAudio} onTranscript={setSpokenText} disabled={busy} />
                  {spokenText && (
                    <p className="rounded-xl border border-line-700 bg-ink-850 px-3 py-2 text-xs text-text-300">
                      Heard: <span className="font-medium text-text-100">{spokenText}</span>
                    </p>
                  )}
                </div>
              )}
            </Step>

            <Step n={3} title="See your price">
              <button
                type="button"
                className={`${primaryButtonClass} rounded-full py-3`}
                disabled={busy || !ready}
                onClick={askQuote}
              >
                {busy && !quote ? (
                  <span className="inline-flex items-center gap-2">
                    <span className="shield-dots" aria-hidden><i /><i /><i /></span>
                    Working out your price…
                  </span>
                ) : (
                  "Get a quote"
                )}
              </button>
            </Step>
          </section>

          {quote && (
            <div className="flex flex-col gap-3">
              <QuoteCard policy={quote} />
              {quote.status === "quoted" && (
                <button type="button" className="dash-cta justify-center py-3 text-base" disabled={busy} onClick={() => activate(quote)}>
                  Pay {rupees(quote.weekly_premium)} and start 7-day cover
                </button>
              )}
              {lowBalance && (
                <p className="text-sm text-warn-500">
                  Not enough in the wallet.{" "}
                  <Link href="/wallet" className={linkClass}>Top up</Link>
                </p>
              )}
            </div>
          )}
        </div>

        <div className="dash-in flex flex-col gap-4" style={order(6)}>
          <div role="group" aria-label="Show" className="flex flex-wrap gap-1.5">
            {(["", ...STATUSES] as const).map((st) => (
              <button
                key={st || "all"}
                type="button"
                aria-pressed={status === st}
                onClick={() => setStatus(st)}
                className={`dash-chip capitalize ${status === st ? "cover-filter-on" : ""}`}
              >
                {st || "All"}
              </button>
            ))}
          </div>

          <PagedList
            title="Policies"
            paged={policies}
            empty="No policies yet."
            render={(p) => (
              <button type="button" className="shield-row flex w-full items-center gap-3 text-left" onClick={() => setQuote(p)}>
                <span className="quote-peril h-9 w-9"><Icon name={perilIcon(p.peril)} className="h-4 w-4" /></span>
                <span className="flex-1 min-w-0">
                  <span className="block truncate text-sm font-medium text-text-100">
                    {PERIL_LABEL[p.peril] ?? p.peril} · {rupees(p.coverage_amount)}
                  </span>
                  <span className={mutedClass}>{p.status === "refused" ? "Refused" : `${rupees(p.weekly_premium)} a week`}</span>
                </span>
                <StatusBadge tone={POLICY_TONE[p.status]} label={p.status} />
              </button>
            )}
          />

          {family && <DemoPanel district={family.district} onPaid={() => void onPaid()} />}
        </div>
      </div>
    </div>
  );
}

function Step({ n, title, children }: { n: number; title: string; children: ReactNode }) {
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
