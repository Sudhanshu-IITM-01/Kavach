"use client";

import { useEffect, useState } from "react";

import type { EscalationItem, EscalationStatus } from "@/lib/moderation/types";

const STATUS_BADGE: Record<EscalationStatus, string> = {
  pending_review: "border-warn-500/35 bg-warn-500/12 text-warn-500",
  confirmed_violation: "border-danger-500/35 bg-danger-500/12 text-danger-500",
  overridden_benign: "border-safe-500/35 bg-safe-500/12 text-safe-500",
};

export function EscalationsScreen() {
  const [items, setItems] = useState<EscalationItem[]>([]);
  const [filter, setFilter] = useState<"all" | EscalationStatus>("all");
  const [notes, setNotes] = useState<Record<string, string>>({});

  useEffect(() => {
    fetch("/api/local/moderation/escalations", { cache: "no-store" })
      .then((r) => r.json())
      .then((data: { items: EscalationItem[] }) => setItems(data.items ?? []))
      .catch(() => undefined);
  }, []);

  async function decide(id: string, status: EscalationStatus, defaultNote: string) {
    const reviewerNote = notes[id]?.trim() || defaultNote;
    const res = await fetch("/api/local/moderation/escalations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status, reviewerNote }),
    });
    if (res.ok) {
      const data = (await res.json()) as { items: EscalationItem[] };
      setItems(data.items);
    }
  }

  const pendingCount = items.filter((i) => i.status === "pending_review").length;
  const confirmedCount = items.filter((i) => i.status === "confirmed_violation").length;
  const benignCount = items.filter((i) => i.status === "overridden_benign").length;
  const visible = filter === "all" ? items : items.filter((i) => i.status === filter);

  return (
    <div className="flex flex-col gap-5">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <TriageStat label="Total Escalations" value={String(items.length)} tone="text-text-100" />
        <TriageStat label="Pending Review" value={String(pendingCount)} tone="text-warn-500" />
        <TriageStat label="Confirmed Violations" value={String(confirmedCount)} tone="text-danger-500" />
        <TriageStat label="Overridden Benign" value={String(benignCount)} tone="text-safe-500" />
      </div>

      <section className="dash-card flex flex-col gap-5 p-6">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-2xl font-bold text-text-100">
              Trust &amp; Safety Human Escalation Queue
            </h2>
            <p className="mt-1 text-sm text-text-500">
              Ambiguous dialect cases (0.38–0.72 risk) &amp; severe flags arrive here with exact timestamps for 1-click human decisioning.
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {(["all", "pending_review", "confirmed_violation", "overridden_benign"] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setFilter(st)}
                className={`rounded-full border px-3 py-1 text-xs font-semibold capitalize ${
                  filter === st ? "border-ember-500 bg-ember-500 text-ink-900" : "border-line-700 bg-ink-900 text-text-300"
                }`}
              >
                {st.replaceAll("_", " ")}
              </button>
            ))}
          </div>
        </header>

        <ul className="flex flex-col gap-3">
          {visible.map((item) => (
            <li key={item.id} className="rounded-2xl border border-line-700 bg-ink-850 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="font-mono font-bold text-text-100">{item.id}</span>
                  <span className="rounded-full border border-line-700 bg-ink-900 px-2.5 py-0.5 font-semibold uppercase text-text-300">
                    {item.modality}
                  </span>
                  <span className="rounded-full border border-line-700 bg-ink-900 px-2.5 py-0.5 font-semibold text-dusk-teal-700">
                    {item.dialect}
                  </span>
                  {item.timestamps.map((ts, idx) => (
                    <span key={`${ts}-${idx}`} className="rounded-full bg-obsidian-950 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-ink-900">
                      [{ts}]
                    </span>
                  ))}
                </div>
                <span className={`rounded-full border px-3 py-0.5 text-xs font-bold capitalize ${STATUS_BADGE[item.status]}`}>
                  {item.status.replaceAll("_", " ")}
                </span>
              </div>

              <p className="mt-2.5 rounded-xl bg-ink-900 p-3 text-sm font-medium text-text-100">
                {item.maskedTranscript}
              </p>
              <p className="mt-2 text-xs text-text-300">{item.explanation}</p>

              <div className="mt-3 flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={notes[item.id] ?? ""}
                  onChange={(e) => setNotes((prev) => ({ ...prev, [item.id]: e.target.value }))}
                  placeholder="Optional T&S reviewer note…"
                  className="min-w-[200px] flex-1 rounded-full border border-line-700 bg-ink-900 px-3 py-1.5 text-xs text-text-100 focus:border-ember-500 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => void decide(item.id, "confirmed_violation", "Confirmed violation by T&S reviewer.")}
                  className="rounded-full border border-danger-500/35 bg-danger-500/10 px-3.5 py-1.5 text-xs font-bold text-danger-500 hover:bg-danger-500/20"
                >
                  Confirm Violation
                </button>
                <button
                  type="button"
                  onClick={() => void decide(item.id, "overridden_benign", "Overridden as benign regional banter.")}
                  className="rounded-full border border-safe-500/35 bg-safe-500/10 px-3.5 py-1.5 text-xs font-bold text-safe-500 hover:bg-safe-500/20"
                >
                  Override as Benign Banter
                </button>
              </div>
              {item.reviewerNote && <p className="mt-2 text-xs text-text-500">Audit note: {item.reviewerNote}</p>}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

function TriageStat({ label, value, tone }: { label: string; value: string; tone: string }) {
  return (
    <section className="dash-card flex flex-col gap-1 p-4">
      <span className="text-xs font-semibold text-text-500">{label}</span>
      <span className={`font-display text-2xl font-extrabold ${tone}`}>{value}</span>
    </section>
  );
}
