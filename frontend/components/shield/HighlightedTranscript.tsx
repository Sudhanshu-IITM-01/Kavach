"use client";

import type { ReactNode } from "react";

import type { RedFlag } from "@/types/api";

/** Renders the analyzed transcript/message with matched red-flag quotes highlighted inline. */
export function HighlightedTranscript({ text, flags }: { text: string; flags: RedFlag[] }) {
  if (!text.trim()) return null;

  const ranges: Array<{ start: number; end: number; reason: string }> = [];
  const lower = text.toLowerCase();
  for (const flag of flags) {
    const q = flag.quote.trim();
    if (!q) continue;
    const idx = lower.indexOf(q.toLowerCase());
    if (idx === -1) continue;
    const end = idx + q.length;
    const overlaps = ranges.some((r) => idx < r.end && end > r.start);
    if (!overlaps) ranges.push({ start: idx, end, reason: flag.reason });
  }
  ranges.sort((a, b) => a.start - b.start);

  const nodes: ReactNode[] = [];
  let cursor = 0;
  for (let i = 0; i < ranges.length; i++) {
    const r = ranges[i];
    if (r.start > cursor) {
      nodes.push(<span key={`t-${i}`}>{text.slice(cursor, r.start)}</span>);
    }
    nodes.push(
      <mark
        key={`m-${i}`}
        title={r.reason}
        className="rounded-md bg-danger-500/12 px-1.5 py-0.5 font-medium text-danger-500 underline decoration-danger-500/40 underline-offset-2"
      >
        {text.slice(r.start, r.end)}
      </mark>,
    );
    cursor = r.end;
  }
  if (cursor < text.length) {
    nodes.push(<span key="tail">{text.slice(cursor)}</span>);
  }

  return (
    <p
      dir="auto"
      className="rounded-2xl border border-line-700 bg-ink-850 p-3.5 font-[family-name:var(--font-regional)] text-sm leading-relaxed text-text-100"
    >
      {nodes}
    </p>
  );
}
