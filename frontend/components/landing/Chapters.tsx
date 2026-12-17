"use client";

import { useRef, type CSSProperties, type ReactNode } from "react";

import { useScrollSteps } from "@/components/landing/motion";

interface Beat {
  line: string;
  body: string;
}

/** A pinned chapter: a tall section whose stage stays on screen while the scroll moves it through its beats. */
function Pinned({ id, label, beats, tone, children }: {
  id: string;
  label: string;
  beats: readonly Beat[];
  tone: "dusk" | "storm";
  children: (step: number) => ReactNode;
}) {
  const ref = useRef<HTMLElement>(null);
  const step = useScrollSteps(ref, beats.length);
  return (
    <section ref={ref} id={id} aria-labelledby={`${id}-title`} className={`land-pin land-pin-${tone}`} style={{ "--p": 0 } as CSSProperties}>
      <div className="land-stage">
        <div className="land-stage-copy">
          <p className="land-kicker">{label}</p>
          <h2 id={`${id}-title`} className="sr-only">{label}</h2>
          <ol className="land-beats">
            {beats.map((b, i) => (
              <li key={b.line} data-on={i === step || undefined} aria-current={i === step ? "step" : undefined}>
                <span className="land-serif land-beat-line">{b.line}</span>
                <span className="land-beat-body">{b.body}</span>
              </li>
            ))}
          </ol>
          <div className="land-progress" aria-hidden><span /></div>
        </div>
        <div className="land-stage-art">{children(step)}</div>
      </div>
    </section>
  );
}

const CALL_BEATS = [
  { line: "It listens.", body: "Put the caller on speaker and record, or upload the recording. Kavach turns the speech into text." },
  { line: "It finds the giveaway.", body: "Its scam-risk model scores the call, and the caller's own words that give it away are lit up, each with its reason." },
  { line: "It warns the family.", body: "A clear verdict and a warning read out in the family's language. One tap drafts the cybercrime complaint." },
] as const;

/** Chapter 01: a call is checked. The phone card fills in beat by beat; the ring fills with the scroll. */
export function CallStory() {
  return (
    <Pinned id="call" label="01 · The call" beats={CALL_BEATS} tone="dusk">
      {(step) => (
        <div className="land-phone" data-step={step}>
          <div className="land-phone-head">
            <span className="land-dot-live" /> Checking a call
          </div>
          <div className="land-wave" aria-hidden>
            {Array.from({ length: 28 }, (_, i) => (
              <span key={i} style={{ "--i": i } as CSSProperties} />
            ))}
          </div>
          <p className="land-phone-text">
            &ldquo;Your account will be <mark className="land-flag">blocked today</mark>. Just tell me the{" "}
            <mark className="land-flag">OTP you received</mark>.&rdquo;
          </p>
          <div className="land-verdict">
            <div className="land-ring" aria-hidden>
              <span>93%</span>
            </div>
            <div>
              <p className="font-display text-2xl tracking-widest text-danger-500">Scam</p>
              <p className="text-sm text-text-300">Looks like: fake KYC</p>
            </div>
          </div>
          <p className="land-chip">
            <span className="land-eq" aria-hidden><i /><i /><i /></span> Warning played aloud
          </p>
        </div>
      )}
    </Pinned>
  );
}

const STORM_BEATS = [
  { line: "The air or sky turns.", body: "Each week of cover names one reading for your district: hazardous AQI smog, extreme heatwaves, or heavy monsoon rain." },
  { line: "It crosses the line.", body: "Kavach checks the live reading for your Delhi-NCR district. No adjuster, no forms, no argument about what happened." },
  { line: "The money arrives.", body: "The cover amount lands in the family wallet by itself, and a spoken notice says so." },
] as const;

const AQI_LEVELS = ["210", "355", "448"] as const;

/** Chapter 02: weather/AQI cover pays. The gauge climbs past the line, a payout drops. */
export function StormStory() {
  return (
    <Pinned id="storm" label="02 · The storm" beats={STORM_BEATS} tone="storm">
      {(step) => (
        <div className="land-storm" data-step={step}>
          <div className="land-rain" aria-hidden />
          <div className="land-gauge" aria-hidden>
            <div className="land-gauge-fill" />
            <div className="land-gauge-line">
              <span>pays at 400 AQI</span>
            </div>
          </div>
          <div className="land-storm-read">
            <p className="land-kicker">AQI in New Delhi · example</p>
            <p className="font-display text-6xl text-text-100">
              {AQI_LEVELS[step]}
              <span className="ml-2 text-xl text-text-300">AQI</span>
            </p>
          </div>
          <div className="land-ticket" aria-live="polite">
            {step === 2 && (
              <>
                <p className="text-3xl font-semibold text-safe-500">+₹10,000</p>
                <p className="text-sm text-text-300">Paid into the family wallet · no claim form</p>
              </>
            )}
          </div>
        </div>
      )}
    </Pinned>
  );
}
