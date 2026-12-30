"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";

import type { DialectId, Modality, ModerationResult } from "@/lib/moderation/types";

const PRESETS: ReadonlyArray<{
  label: string;
  tag: string;
  modality: Modality;
  dialect: DialectId;
  durationSec: number;
  contextTurns: string;
  text: string;
}> = [
  {
    label: "Hinglish Friendly Banter",
    tag: "Benign · Keyword Filter Trap",
    modality: "audio",
    dialect: "auto",
    durationSec: 18,
    contextTurns: "Two friends joking before IPL match",
    text: "Yaar tu ekdum pagal hai haha, chal aaj cricket match dekhte hain bro!",
  },
  {
    label: "Threat + Doxxing Video",
    tag: "Violation · Timestamped",
    modality: "video",
    dialect: "auto",
    durationSec: 32,
    contextTurns: "Heated livestream comment & clip",
    text: "[00:02] Arey stream pe sab dekh rahe hain.\n[00:14] Sun be, tera address nikal liya hai, kal ghar aake maar dunga aur teri photos leak karunga!",
  },
  {
    label: "Conflicting Tone (Escalate)",
    tag: "Ambiguous → Human Queue",
    modality: "audio",
    dialect: "auto",
    durationSec: 20,
    contextTurns: "Gaming voice chat lobby",
    text: "Arey yaar tu kya ukhad lega, itna bakwas band kar bro!",
  },
  {
    label: "Marathi Meme / OCR",
    tag: "Image · Regional Hate",
    modality: "image",
    dialect: "auto",
    durationSec: 15,
    contextTurns: "Forwarded regional meme screenshot",
    text: "नालायक कुत्रा, आमच्या भागातून निघून जा नाहीतर बघून घेईन.",
  },
  {
    label: "Punjabi Threat (Gurmukhi)",
    tag: "Video · Punjabi Extortion",
    modality: "video",
    dialect: "pa-punjabi",
    durationSec: 24,
    contextTurns: "Direct DM video threat",
    text: "ਤੈਨੂੰ ਜਾਨੋਂ ਮਾਰ ਦਿਆਂਗਾ ਅਤੇ ਤੇਰੀ ਫੋਟੋ ਲੀਕ ਕਰਾਂਗਾ।",
  },
];

const VERDICT_STYLE = {
  violation: {
    badge: "border-danger-500/35 bg-danger-500/12 text-danger-500",
    label: "Violation Confirmed",
  },
  ambiguous: {
    badge: "border-warn-500/35 bg-warn-500/12 text-warn-500",
    label: "Ambiguous → Escalated to Human",
  },
  banter_safe: {
    badge: "border-safe-500/35 bg-safe-500/12 text-safe-500",
    label: "Benign / Banter Cleared",
  },
} as const;

export function ModerateScreen() {
  const [modality, setModality] = useState<Modality>("video");
  const [dialect, setDialect] = useState<DialectId>("auto");
  const [text, setText] = useState(PRESETS[1].text);
  const [contextTurns, setContextTurns] = useState(PRESETS[1].contextTurns);
  const [durationSec, setDurationSec] = useState(32);
  const [mediaFile, setMediaFile] = useState<File | null>(null);
  const mediaElRef = useRef<HTMLMediaElement | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ModerationResult | null>(null);

  const mediaUrl = useMemo(() => (mediaFile ? URL.createObjectURL(mediaFile) : null), [mediaFile]);

  useEffect(() => {
    return () => {
      if (mediaUrl) URL.revokeObjectURL(mediaUrl);
    };
  }, [mediaUrl]);

  function seekMediaTo(sec: number | null) {
    if (sec === null || !mediaElRef.current) return;
    mediaElRef.current.currentTime = Math.max(0, sec);
    void mediaElRef.current.play().catch(() => undefined);
  }

  async function runModeration() {
    setBusy(true);
    setError(null);
    try {
      let res: Response;
      if (mediaFile) {
        const form = new FormData();
        form.append("modality", modality);
        form.append("dialect", dialect);
        form.append("text", text);
        form.append("contextTurns", contextTurns);
        form.append("durationSec", String(durationSec));
        form.append("media", mediaFile, mediaFile.name);
        res = await fetch("/api/local/moderation", { method: "POST", body: form });
      } else {
        res = await fetch("/api/local/moderation", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ modality, dialect, text, contextTurns, durationSec }),
        });
      }
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Moderation failed");
      setResult(data as ModerationResult);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to run moderation.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid gap-5 lg:grid-cols-[1.2fr_1fr]">
      <section className="dash-card flex flex-col gap-5 p-6">
        <header>
          <span className="inline-flex items-center rounded-full border border-ember-500/25 bg-ember-500/10 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-ember-600">
            Kavach · Problem 6 Indic Moderation
          </span>
          <h2 className="font-display mt-2 text-2xl font-bold text-text-100">
            Multimodal Harm &amp; Abuse Studio
          </h2>
          <p className="mt-1 text-sm text-text-500">
            Evaluate context across Indic Audio, Image (OCR), Video clips, and Text — pinpointing exact timestamps &amp; reducing false positives on banter.
          </p>
        </header>

        <div className="grid gap-2 sm:grid-cols-2">
          {PRESETS.map((p) => (
            <button
              key={p.label}
              type="button"
              onClick={() => {
                setModality(p.modality);
                setDialect(p.dialect);
                setText(p.text);
                setContextTurns(p.contextTurns);
                setDurationSec(p.durationSec);
                setMediaFile(null);
              }}
              className="flex flex-col items-start gap-0.5 rounded-2xl border border-line-700 bg-ink-850 px-3.5 py-2.5 text-left transition-colors hover:border-ember-500/50 hover:bg-ink-900"
            >
              <span className="text-xs font-bold text-text-100">{p.label}</span>
              <span className="text-[11px] text-text-500">{p.tag}</span>
            </button>
          ))}
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-semibold uppercase tracking-wide text-text-300">Modality</span>
            <div className="flex flex-wrap gap-1.5">
              {(["audio", "image", "video", "text"] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setModality(m)}
                  className={`rounded-full border px-3 py-1 text-xs font-semibold capitalize transition-colors ${
                    modality === m
                      ? "border-ember-500 bg-ember-500 text-ink-900"
                      : "border-line-700 bg-ink-900 text-text-300 hover:border-text-500"
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>

          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-semibold uppercase tracking-wide text-text-300">Indic Dialect</span>
            <select
              value={dialect}
              onChange={(e) => setDialect(e.target.value as DialectId)}
              className="rounded-xl border border-line-700 bg-ink-900 px-3 py-2 text-sm text-text-100 focus:border-ember-500 focus:outline-none"
            >
              <option value="auto">Auto-Detect Indic Language / Script</option>
              <option value="hi-hinglish">Hinglish (Code-Mixed)</option>
              <option value="hi-devanagari">Hindi (Devanagari)</option>
              <option value="or-odia">Odia (or-IN)</option>
              <option value="mr-marathi">Marathi (mr-IN)</option>
              <option value="ta-tanglish">Tamil / Tanglish</option>
              <option value="bn-bengali">Bengali (bn-IN)</option>
              <option value="pa-punjabi">Punjabi (pa-IN)</option>
            </select>
          </label>
        </div>

        {(modality === "audio" || modality === "video" || modality === "image") && (
          <div className="flex flex-col gap-3 rounded-2xl border border-dashed border-line-700 bg-ink-850 px-4 py-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <label className="flex flex-col gap-1 text-xs text-text-300">
                <span className="font-semibold text-text-100">
                  Optional {modality.toUpperCase()} upload (Audio/Video seekable by [mm:ss]; Gnani ASR if configured)
                </span>
                <input
                  type="file"
                  accept={modality === "image" ? "image/*" : modality === "video" ? "video/*" : "audio/*"}
                  onChange={(e) => setMediaFile(e.target.files?.[0] ?? null)}
                  className="text-xs text-text-500"
                />
              </label>
              {(modality === "audio" || modality === "video") && (
                <label className="flex items-center gap-2 text-xs text-text-300">
                  <span>Clip length (s):</span>
                  <input
                    type="number"
                    min={5}
                    max={600}
                    value={durationSec}
                    onChange={(e) => setDurationSec(Number(e.target.value) || 20)}
                    className="w-16 rounded-lg border border-line-700 bg-ink-900 px-2 py-1 text-center text-xs text-text-100"
                  />
                </label>
              )}
            </div>
            {mediaUrl && modality === "audio" && (
              <audio
                ref={(el) => {
                  mediaElRef.current = el;
                }}
                controls
                src={mediaUrl}
                onLoadedMetadata={(e) => {
                  const d = Math.round(e.currentTarget.duration);
                  if (Number.isFinite(d) && d > 0) setDurationSec(d);
                }}
                className="w-full"
              />
            )}
            {mediaUrl && modality === "video" && (
              <video
                ref={(el) => {
                  mediaElRef.current = el;
                }}
                controls
                src={mediaUrl}
                onLoadedMetadata={(e) => {
                  const d = Math.round(e.currentTarget.duration);
                  if (Number.isFinite(d) && d > 0) setDurationSec(d);
                }}
                className="max-h-52 w-full rounded-xl bg-obsidian-950"
              />
            )}
            {mediaUrl && modality === "image" && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={mediaUrl}
                alt="Uploaded meme or screenshot preview"
                className="max-h-52 w-auto self-start rounded-xl border border-line-700 object-contain"
              />
            )}
          </div>
        )}

        <label className="flex flex-col gap-1.5">
          <span className="text-xs font-semibold uppercase tracking-wide text-text-300">
            Transcript / Extracted OCR Text / Message
          </span>
          <textarea
            rows={3}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Paste Indic transcript, OCR meme text, or chat utterance…"
            className="w-full rounded-xl border border-line-700 bg-ink-900 px-3.5 py-2.5 text-sm text-text-100 focus:border-ember-500 focus:outline-none"
          />
        </label>

        <label className="flex flex-col gap-1.5">
          <span className="text-xs font-semibold uppercase tracking-wide text-text-300">
            Conversational Context (Prior Turns / Scene)
          </span>
          <input
            value={contextTurns}
            onChange={(e) => setContextTurns(e.target.value)}
            placeholder="e.g. Two college friends joking during match, or unsolicited threat DM"
            className="w-full rounded-xl border border-line-700 bg-ink-900 px-3.5 py-2 text-sm text-text-100 focus:border-ember-500 focus:outline-none"
          />
        </label>

        {error && <p className="text-sm text-danger-500">{error}</p>}

        <button
          type="button"
          disabled={busy || (!text.trim() && !mediaFile)}
          onClick={() => void runModeration()}
          className="w-full rounded-full bg-ember-500 px-5 py-3 text-sm font-bold text-ink-900 shadow-sm transition-colors hover:bg-ember-600 disabled:opacity-50"
        >
          {busy ? "Analyzing Indic Context…" : "Analyze Content & Timestamps"}
        </button>
      </section>

      <div className="flex flex-col gap-4">
        {result ? (
          <>
            <section className="dash-card flex flex-col gap-4 p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className={`rounded-full border px-3 py-1 text-xs font-bold ${VERDICT_STYLE[result.verdict].badge}`}>
                  {VERDICT_STYLE[result.verdict].label}
                </span>
                <span className="rounded-full border border-line-700 bg-ink-850 px-3 py-1 text-xs font-semibold text-text-300">
                  {result.detectedDialect} · {Math.round(result.riskScore * 100)}% risk
                </span>
              </div>

              <p className="text-sm leading-relaxed text-text-100">{result.explanation}</p>

              {result.contextSignals.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {result.contextSignals.map((sig, idx) => (
                    <span
                      key={idx}
                      className="rounded-full border border-line-700 bg-ink-850 px-2.5 py-1 text-[11px] font-medium text-text-300"
                    >
                      {sig}
                    </span>
                  ))}
                </div>
              )}

              {result.spans.length > 0 && (
                <div className="flex flex-col gap-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-text-500">
                    Violation Timestamps &amp; Explainability
                  </h3>
                  <ul className="flex flex-col gap-2">
                    {result.spans.map((sp, idx) => (
                      <li key={idx} className="rounded-2xl border border-line-700 bg-ink-850 p-3 text-xs">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-bold text-danger-500">&ldquo;{sp.quote}&rdquo;</span>
                          {sp.timestampLabel && (
                            <button
                              type="button"
                              onClick={() => seekMediaTo(sp.startSec)}
                              title={mediaUrl ? "Jump media player to timestamp" : "Violation timestamp"}
                              className="rounded-full bg-obsidian-950 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-ink-900 transition-opacity hover:opacity-85"
                            >
                              [{sp.timestampLabel}]{mediaUrl ? " ▶" : ""}
                            </button>
                          )}
                        </div>
                        <p className="mt-1 text-text-300">{sp.reason}</p>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div>
                <h3 className="mb-1.5 text-xs font-bold uppercase tracking-wider text-text-500">
                  Highlighted &amp; PII-Masked Output
                </h3>
                <HighlightedText text={result.maskedTranscript} quotes={result.spans.map((s) => s.quote)} />
              </div>

              {result.escalateToHuman && (
                <div className="flex items-center justify-between gap-3 rounded-2xl border border-warn-500/30 bg-warn-500/10 px-4 py-3 text-xs text-warn-500">
                  <span className="font-semibold">
                    {result.escalationId
                      ? `Case ${result.escalationId} logged to Human Escalation Queue.`
                      : "Ambiguous / flagged case logged to Human Escalation Queue."}
                  </span>
                  <Link href="/escalations" className="font-bold underline">Review →</Link>
                </div>
              )}
            </section>

            <section className="dash-card dash-command flex flex-col gap-2 p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-ember-300">
                  Kavach vs. Static Keyword Filter
                </span>
                <span className="rounded-full bg-ink-900/10 px-2.5 py-0.5 text-[11px] font-semibold text-ink-900">
                  {result.baselineComparison.wouldBeFalsePositive ? "False Positive Prevented" : "Baseline Diff"}
                </span>
              </div>
              <p className="text-sm text-ink-900/90">{result.baselineComparison.summary}</p>
            </section>
          </>
        ) : (
          <section className="dash-card dash-command flex flex-col justify-between gap-4 p-6">
            <div>
              <span className="rounded-full border border-ember-300/35 bg-ember-500/20 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-ember-300">
                Ready to Evaluate
              </span>
              <h3 className="font-display mt-3 text-xl font-bold text-ink-900">
                Test banter vs. abuse in 7 Indic languages
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-ink-900/80">
                Pick any scenario on the left and click <strong>Analyze Content &amp; Timestamps</strong> to inspect timestamped violations, inline rationale, PII masking, and how Kavach beats static keyword filters.
              </p>
            </div>
            <div className="flex flex-wrap gap-2 text-xs">
              <Link href="/escalations" className="dash-cta">
                Open Escalation Queue →
              </Link>
              <Link href="/benchmark" className="rounded-full border border-ink-900/20 bg-ink-900/10 px-4 py-2 font-semibold text-ink-900">
                View Dialect Benchmark
              </Link>
            </div>
          </section>
        )}
      </div>
    </div>
  );
}

function HighlightedText({ text, quotes }: { text: string; quotes: string[] }) {
  if (!quotes.length) {
    return <p className="rounded-2xl border border-line-700 bg-ink-850 p-3 text-sm text-text-100">{text}</p>;
  }
  const nodes: ReactNode[] = [];
  const lower = text.toLowerCase();
  const spans: Array<[number, number]> = [];
  for (const q of quotes) {
    const idx = lower.indexOf(q.toLowerCase());
    if (idx !== -1) spans.push([idx, idx + q.length]);
  }
  spans.sort((a, b) => a[0] - b[0]);
  let cursor = 0;
  for (let i = 0; i < spans.length; i++) {
    const [s, e] = spans[i];
    if (s < cursor) continue;
    if (s > cursor) nodes.push(<span key={`t-${i}`}>{text.slice(cursor, s)}</span>);
    nodes.push(
      <mark key={`m-${i}`} className="rounded bg-danger-500/15 px-1 font-semibold text-danger-500 underline">
        {text.slice(s, e)}
      </mark>,
    );
    cursor = e;
  }
  if (cursor < text.length) nodes.push(<span key="tail">{text.slice(cursor)}</span>);
  return <p className="rounded-2xl border border-line-700 bg-ink-850 p-3 text-sm leading-relaxed text-text-100">{nodes}</p>;
}
