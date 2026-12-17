"use client";

import { useRef } from "react";

import { Ctas } from "@/components/landing/LandingNav";
import { usePointerLens } from "@/components/landing/motion";

/** One made-up scam call. Flagged phrases are what Scam Shield highlights as red flags. */
const CALL: { who: string; parts: (string | { flag: string; why: string })[] }[] = [
  { who: "Caller", parts: ["Namaskar sir, I'm calling from your bank's KYC department."] },
  { who: "Caller", parts: ["Your account will be ", { flag: "blocked today", why: "urgency" }, " unless we verify it now."] },
  { who: "Elder", parts: ["What do I have to do?"] },
  { who: "Caller", parts: ["Just tell me the ", { flag: "OTP you received", why: "asks for an OTP" }, " and I'll stop it."] },
  { who: "Caller", parts: [{ flag: "Don't tell your family", why: "secrecy" }, ", this is confidential."] },
];

function Transcript({ sharp }: { sharp: boolean }) {
  return (
    <div className={sharp ? "land-glass-sharp" : "land-glass-blur"} aria-hidden={sharp}>
      {CALL.map((line, i) => (
        <p key={i} className="land-line">
          <span className="land-who">{line.who}</span>
          <span>
            {line.parts.map((part, j) =>
              typeof part === "string" ? (
                <span key={j}>{part}</span>
              ) : (
                <mark key={j} className="land-flag" data-why={part.why}>{part.flag}</mark>
              ),
            )}
          </span>
        </p>
      ))}
    </div>
  );
}

/** Headline, promise and calls to action beside a frosted pane: the pointer is a clear lens that shows the scam
 *  call behind the glass, with its red flags lit, the way Scam Shield sees it. */
export function Hero({ signedIn }: { signedIn: boolean }) {
  const glass = useRef<HTMLDivElement>(null);
  usePointerLens(glass);
  return (
    <section id="top" aria-labelledby="hero-title" className="land-hero">
      <div className="land-hero-copy">
        <p className="land-kicker">Voice-first safety net · Delhi-NCR</p>
        <h1 id="hero-title" className="land-display">
          Some voices lie.
          <br />
          <em className="land-serif text-ember-600">Kavach hears them.</em>
        </h1>
        <p className="max-w-md text-lg text-text-300">
          It catches scam calls before the money goes, and pays weekly weather cover into the family wallet the moment
          the storm crosses the line. Then it tells the family, out loud, in Hindi or English.
        </p>
        <div className="flex flex-wrap gap-3">
          <Ctas signedIn={signedIn} size="lg" />
        </div>
      </div>
      <div className="land-hero-glass-wrap">
        <div ref={glass} className="land-glass" role="img" aria-label="A scam call seen through frosted glass. Its red flags: blocked today, OTP you received, don't tell your family.">
          <div className="land-glass-head">
            <span className="land-dot-live" /> Incoming call · unknown number
          </div>
          <Transcript sharp={false} />
          <Transcript sharp />
          <div className="land-lens-ring" />
        </div>
        <p className="land-hint">Move to look through the glass · Scroll to hear the story</p>
      </div>
    </section>
  );
}
