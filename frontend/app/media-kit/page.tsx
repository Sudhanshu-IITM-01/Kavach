"use client";

import Image from "next/image";
import { useState, useSyncExternalStore } from "react";

import { DuneCurve } from "@/components/DuneCurve";
import { Paginator } from "@/components/Paginator";
import { QuoteCard } from "@/components/QuoteCard";
import { RedFlagList } from "@/components/RedFlagList";
import { ScrollPanel } from "@/components/ScrollPanel";
import { StatusBadge } from "@/components/StatusBadge";
import { VerdictCard } from "@/components/VerdictCard";
import {
  fieldClass,
  headingClass,
  inlinePrimaryButtonClass,
  labelClass,
  mutedClass,
  secondaryButtonClass,
} from "@/components/ui";
import { SAMPLE_FLAGS, SAMPLE_QUOTE, SAMPLE_REFUSAL, SWATCHES } from "@/app/media-kit/samples";

/** Living style guide for the "Dusk Dune" theme. Public, no login; also used for the README and demo video. */
export default function MediaKit() {
  const hex = useSyncExternalStore(subscribeNever, readTokenHex, () => NO_HEX);
  const [page, setPage] = useState(1);

  return (
    <main className="min-h-screen bg-ink-950">
      <header className="bg-dusk px-8 pb-16 pt-12">
        <div className="mx-auto flex max-w-5xl items-center gap-4">
          <Image src="/logo.svg" alt="Kavach logo" width={56} height={56} priority />
          <div>
            <h1 className="font-display text-5xl font-bold">Dusk Dune</h1>
            <p className="text-text-100/90">The Kavach media kit: colour, type and components.</p>
          </div>
        </div>
        <DuneCurve />
      </header>
      <div className="mx-auto flex max-w-5xl flex-col gap-12 px-8 py-10">
        <Section title="Colour">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {SWATCHES.map((s) => (
              <figure key={s.token} className="overflow-hidden rounded-xs border border-line-700">
                <div className="h-16" style={{ background: `var(--color-${s.token})` }} />
                <figcaption className="bg-ink-900 p-2 text-xs">
                  <span className="block font-medium text-text-100">--{s.token}</span>
                  <span className="block text-text-500">{hex[s.token] ?? ""}</span>
                  <span className="block text-text-300">{s.use}</span>
                </figcaption>
              </figure>
            ))}
          </div>
          <div className="bg-dusk mt-4 h-20 rounded-xs" aria-label="Hero gradient" />
        </Section>
        <Section title="Type">
          <p className="font-display text-5xl font-bold">Scam · Safe</p>
          <p className="font-display text-2xl">Display: Silkscreen, uppercase, 0.04em</p>
          <p className="text-lg">Body: Inter 16px / 1.5. Calm, plain words for every family member.</p>
          <p className="font-[family-name:var(--font-regional)] text-lg">ଓଡ଼ିଆ: ଆପଣଙ୍କ ପରିବାର ସୁରକ୍ଷିତ · हिंदी: आपका परिवार सुरक्षित है</p>
          <p className={mutedClass}>Regional: Noto Sans Oriya and Noto Sans Devanagari.</p>
        </Section>
        <Section title="Controls">
          <div className="flex flex-wrap items-end gap-3">
            <button type="button" className={inlinePrimaryButtonClass}>Primary</button>
            <button type="button" className={secondaryButtonClass}>Secondary</button>
            <button type="button" className={inlinePrimaryButtonClass} disabled>Disabled</button>
            <label className="flex flex-col gap-1.5">
              <span className={labelClass}>Input</span>
              <input className={fieldClass} placeholder="Placeholder" />
            </label>
          </div>
          <div className="flex flex-wrap gap-2">
            <StatusBadge tone="danger" label="scam" />
            <StatusBadge tone="warn" label="suspicious" />
            <StatusBadge tone="safe" label="safe" />
            <StatusBadge tone="info" label="quoted" />
            <StatusBadge tone="muted" label="expired" />
          </div>
        </Section>
        <Section title="Verdicts">
          <div className="grid gap-4 md:grid-cols-3">
            <VerdictCard verdict="scam" scamProbability={0.97} scamType="DIGITAL_ARREST" />
            <VerdictCard verdict="suspicious" scamProbability={0.64} scamType="FAKE_KYC" />
            <VerdictCard verdict="safe" scamProbability={0.04} scamType={null} />
          </div>
          <RedFlagList flags={SAMPLE_FLAGS} />
        </Section>
        <Section title="Cover">
          <div className="grid gap-4 md:grid-cols-2">
            <QuoteCard policy={SAMPLE_QUOTE} playAudio={false} />
            <QuoteCard policy={SAMPLE_REFUSAL} playAudio={false} />
          </div>
        </Section>
        <Section title="Lists">
          <div className="max-w-md">
            <ScrollPanel title="Transactions" footer={<Paginator page={page} totalPages={3} onPage={setPage} />}>
              <ul className="divide-y divide-line-700">
                {Array.from({ length: 8 }, (_, i) => (
                  <li key={i} className="flex justify-between px-4 py-3">
                    <span>Row {(page - 1) * 8 + i + 1}</span>
                    <span className="text-text-500">Fixed height, inner scroll</span>
                  </li>
                ))}
              </ul>
            </ScrollPanel>
          </div>
        </Section>
      </div>
    </main>
  );
}

const NO_HEX: Record<string, string> = {};
let tokenHex: Record<string, string> | null = null;
const subscribeNever = () => () => undefined;

/** Hex values are read from the CSS variables, so tokens.css stays the only place they're written. */
function readTokenHex(): Record<string, string> {
  if (!tokenHex) {
    const style = getComputedStyle(document.documentElement);
    tokenHex = Object.fromEntries(SWATCHES.map((s) => [s.token, style.getPropertyValue(`--color-${s.token}`).trim()]));
  }
  return tokenHex;
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-4">
      <h2 className={headingClass}>{title}</h2>
      {children}
    </section>
  );
}
