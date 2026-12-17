"use client";

import Link from "next/link";
import { useState } from "react";

import { AudioPlayer } from "@/components/AudioPlayer";
import { RedFlagList } from "@/components/RedFlagList";
import { RegionalText } from "@/components/RegionalText";
import { HighlightedTranscript } from "@/components/shield/HighlightedTranscript";
import { VerdictCard } from "@/components/VerdictCard";
import { headingClass, linkClass, mutedClass, panelClass, secondaryButtonClass } from "@/components/ui";
import { useServices } from "@/lib/apiContext";
import { useUiStore } from "@/store/uiStore";
import type { CallDetail, Report } from "@/types/api";

/** One analysed call: verdict, red flags, the explanation and spoken warning, and a complaint draft for scams. */
export function CallResult({ call }: { call: CallDetail }) {
  const { api } = useServices();
  const notify = useUiStore((s) => s.notify);
  const notifyError = useUiStore((s) => s.notifyError);
  const [report, setReport] = useState<Report | null>(null);
  const [drafting, setDrafting] = useState(false);

  async function draft() {
    setDrafting(true);
    try {
      setReport(await api.post<Report>(`/calls/${call.id}/report`));
    } catch (err) {
      notifyError(err);
    } finally {
      setDrafting(false);
    }
  }

  async function copy(text: string) {
    await navigator.clipboard.writeText(text).then(
      () => notify("success", "Complaint copied."),
      () => notify("error", "Couldn't copy. Select the text and copy it instead."),
    );
  }

  return (
    <div className="grid gap-4 md:grid-cols-2">
      <div className="dash-in md:col-span-2">
        <VerdictCard verdict={call.verdict} scamProbability={call.scam_probability} scamType={call.scam_type} />
      </div>
      <section className={`${panelClass} dash-in flex flex-col gap-3`}>
        <h3 className={headingClass}>What we heard</h3>
        <RegionalText>{call.explanation}</RegionalText>
        {call.warning_audio_file && <AudioPlayer file={call.warning_audio_file} label="Spoken warning" />}
      </section>
      <section className={`${panelClass} dash-in flex flex-col gap-3`}>
        <h3 className={headingClass}>Red flags</h3>
        <RedFlagList flags={call.red_flags} />
      </section>
      {call.transcript.trim() && (
        <section className={`${panelClass} dash-in flex flex-col gap-3 md:col-span-2`}>
          <h3 className={headingClass}>Analyzed transcript</h3>
          <HighlightedTranscript text={call.transcript} flags={call.red_flags} />
        </section>
      )}
      {call.verdict !== "safe" && (
        <section className={`${panelClass} dash-in flex flex-col gap-3 md:col-span-2`}>
          <h3 className={headingClass}>Report it</h3>
          {report ? (
            <>
              <pre className="whitespace-pre-wrap rounded-xl bg-ink-850 p-3 font-sans text-sm text-text-300">
                {report.complaint_text}
              </pre>
              <p className={mutedClass}>File it at cybercrime.gov.in or call 1930.</p>
              <div className="flex flex-wrap items-center gap-3">
                <button type="button" className={secondaryButtonClass} onClick={() => void copy(report.complaint_text)}>
                  Copy complaint
                </button>
                <Link href="/rescue" className={linkClass}>Already paid? Open 1930 Golden-Hour Rescue →</Link>
              </div>
            </>
          ) : (
            <div className="flex flex-wrap items-center gap-3">
              <button type="button" className={secondaryButtonClass} disabled={drafting} onClick={() => void draft()}>
                {drafting ? "Drafting…" : "Draft a cybercrime complaint"}
              </button>
              <Link href="/rescue" className={linkClass}>Already paid? Open 1930 Golden-Hour Rescue →</Link>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
