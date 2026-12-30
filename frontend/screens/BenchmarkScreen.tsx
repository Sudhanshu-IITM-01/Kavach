"use client";

import { useEffect, useState } from "react";

import type { BenchmarkReport } from "@/lib/moderation/types";

export function BenchmarkScreen() {
  const [report, setReport] = useState<BenchmarkReport | null>(null);

  useEffect(() => {
    fetch("/api/local/moderation/benchmark", { cache: "no-store" })
      .then((r) => r.json())
      .then((data: BenchmarkReport) => setReport(data))
      .catch(() => undefined);
  }, []);

  if (!report) return <p className="text-sm text-text-500">Running multi-dialect benchmark…</p>;

  return (
    <div className="flex flex-col gap-5">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <Metric label="Kavach Accuracy" value={`${report.kavachAccuracyPct}%`} tone="text-safe-500" />
        <Metric label="Kavach Macro-F1" value={`${report.kavachMacroF1Pct}%`} tone="text-safe-500" />
        <Metric label="Kavach FPR" value={`${report.kavachFprPct}%`} tone="text-safe-500" />
        <Metric
          label="Keyword Baseline FPR"
          value={`${report.keywordBaselineFprPct}%`}
          sub={`Macro-F1 ${report.keywordBaselineMacroF1Pct}%`}
          tone="text-danger-500"
        />
        <Metric label="False Positives Prevented" value={`${report.falsePositivesPrevented}`} tone="text-ember-600" />
      </div>

      <section className="dash-card p-6">
        <h2 className="font-display text-lg font-bold text-text-100">
          Per-Dialect False Positive Rate &amp; Accuracy Breakdown
        </h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {report.dialectBreakdown.map((d) => (
            <div key={d.dialect} className="rounded-2xl border border-line-700 bg-ink-850 p-3.5 text-xs">
              <div className="flex items-center justify-between font-bold text-text-100">
                <span>{d.dialect}</span>
                <span className="text-text-500">{d.total} cases</span>
              </div>
              <div className="mt-2 flex items-center justify-between text-text-300">
                <span>Kavach Acc / FPR</span>
                <span className="font-semibold text-safe-500">
                  {d.kavachAccuracyPct}% / {d.kavachFprPct}%
                </span>
              </div>
              <div className="mt-1 flex items-center justify-between text-text-300">
                <span>Keyword Filter FPR</span>
                <span className="font-semibold text-danger-500">{d.keywordBaselineFprPct}%</span>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="dash-card overflow-x-auto p-6">
        <header className="mb-4">
          <h2 className="font-display text-xl font-bold text-text-100">
            Multi-Dialect Benchmark vs. Static Keyword Filter ({report.totalCases} Cases)
          </h2>
          <p className="mt-1 text-xs text-text-500">
            Evaluates Hindi, Hinglish, Odia, Marathi, Tanglish, Bengali, Punjabi &amp; Indian English across audio, image, video, and text.
          </p>
        </header>

        <table className="w-full border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-line-700 text-text-500">
              <th className="py-2 pr-3">ID</th>
              <th className="py-2 pr-3">Dialect · Modality</th>
              <th className="py-2 pr-3">Sample</th>
              <th className="py-2 pr-3">True Label</th>
              <th className="py-2 pr-3">Keyword Filter</th>
              <th className="py-2">Kavach</th>
            </tr>
          </thead>
          <tbody>
            {report.cases.map((c) => (
              <tr key={c.id} className="border-b border-line-700/60">
                <td className="whitespace-nowrap py-2.5 pr-3 font-mono font-bold text-text-100">{c.id}</td>
                <td className="py-2.5 pr-3 text-text-300">{c.dialect} · <span className="capitalize">{c.modality}</span></td>
                <td className="max-w-md py-2.5 pr-3 text-text-100">{c.text}</td>
                <td className="py-2.5 pr-3 font-semibold capitalize text-text-300">{c.label.replace("_", " ")}</td>
                <td className={`py-2.5 pr-3 font-semibold ${c.keywordCorrect ? "text-text-300" : "text-danger-500"}`}>
                  {c.keywordFlagged ? "Flagged" : "Cleared"} {!c.keywordCorrect && (c.keywordFlagged ? "(False Pos)" : "(False Neg)")}
                </td>
                <td className={`py-2.5 font-bold ${c.kavachCorrect ? "text-safe-500" : "text-warn-500"}`}>
                  {c.kavachVerdict.replace("_", " ")}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}

function Metric({ label, value, sub, tone }: { label: string; value: string; sub?: string; tone: string }) {
  return (
    <section className="dash-card flex flex-col gap-1 p-5">
      <span className="text-xs font-semibold text-text-500">{label}</span>
      <span className={`font-display text-3xl font-extrabold ${tone}`}>{value}</span>
      {sub && <span className="text-[11px] font-medium text-text-500">{sub}</span>}
    </section>
  );
}
