"use client";

import { useRef, type CSSProperties } from "react";

import { Ctas } from "@/components/landing/LandingNav";
import { useScrollSteps } from "@/components/landing/motion";
import { Icon, type IconName } from "@/components/shell/icons";

const COVERS: { icon: IconName; name: string; pays: string }[] = [
  { icon: "aqi", name: "Severe AQI", pays: "Pays when air quality in your district crosses the hazardous GRAP limit." },
  { icon: "rain", name: "Heavy rain", pays: "Pays when a day's rainfall passes the amount named on the policy." },
  { icon: "sun", name: "Heatwave", pays: "Pays when the day's top temperature passes the limit named on the policy." },
  { icon: "shield", name: "Scam loss", pays: "Can be bought for a weekly premium. It is not paid out automatically yet." },
];

/** Four covers on a ring that turns with the scroll; the one in front is explained underneath. */
export function CoverRing() {
  const ref = useRef<HTMLElement>(null);
  const front = useScrollSteps(ref, COVERS.length);
  return (
    <section ref={ref} id="covers" aria-labelledby="covers-title" className="land-pin land-pin-ring" style={{ "--p": 0 } as CSSProperties}>
      <div className="land-stage land-stage-ring">
        <div className="text-center">
          <p className="land-kicker">03 · Weekly cover</p>
          <h2 id="covers-title" className="land-title">
            Four kinds of cover, <em className="land-serif text-ember-300">one family.</em>
          </h2>
        </div>
        <div className="land-ring-stage">
          <div className="land-ring-core" aria-hidden>
            {/* eslint-disable-next-line @next/next/no-img-element -- a 1 kB static SVG */}
            <img src="/logo.svg" alt="" width={96} height={96} />
          </div>
          <ul className="land-orbit">
            {COVERS.map((c, i) => (
              <li key={c.name} className="land-plate" style={{ "--i": i } as CSSProperties} data-front={i === front || undefined}>
                <Icon name={c.icon} className="h-7 w-7" />
                <span>{c.name}</span>
              </li>
            ))}
          </ul>
        </div>
        <p className="land-ring-caption" aria-live="polite">
          <b className="text-text-100">{COVERS[front].name}.</b> {COVERS[front].pays}
        </p>
      </div>
    </section>
  );
}

const STEPS = [
  { n: "01", title: "Add your family", body: "Earners, whose income weather cover protects, and elders, who get most of the scam calls. Name, role, and optionally an occupation and phone." },
  { n: "02", title: "Check a strange call", body: "Record it on speaker or upload it. In seconds: a verdict, the red flags, and a warning spoken to the family." },
  { n: "03", title: "Get weekly cover", body: "Ask in your own words, by typing or speaking. Pay the premium from the wallet; if the weather crosses the line, it pays back by itself." },
] as const;

/** Three steps in hairline columns. */
export function HowItWorks() {
  return (
    <section id="how" aria-labelledby="how-title" className="land-section land-rise">
      <div className="land-rule">
        <p className="land-kicker">How it works</p>
        <h2 id="how-title" className="land-title max-w-2xl">
          Three steps, then <em className="land-serif text-ember-600">Kavach keeps watch.</em>
        </h2>
      </div>
      <ol className="grid gap-8 md:grid-cols-3">
        {STEPS.map((s) => (
          <li key={s.n} className="land-col">
            <span className="land-kicker">{s.n}</span>
            <h3 className="text-xl font-semibold text-text-100">{s.title}</h3>
            <p className="text-text-300">{s.body}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}

const WORDS = ["हिन्दी", "English"] as const;

/** The supported languages, sliding past in huge type. */
export function Languages() {
  const row = [...WORDS, ...WORDS, ...WORDS, ...WORDS];
  return (
    <section id="languages" aria-labelledby="languages-title" className="land-section land-rise">
      <div className="land-rule">
        <p className="land-kicker">Languages</p>
        <h2 id="languages-title" className="land-title max-w-3xl">
          Made for people who would rather <em className="land-serif text-ember-600">listen than read.</em>
        </h2>
      </div>
      <div className="land-marquee" aria-hidden>
        <div className="land-marquee-track">
          {[0, 1].map((copy) => (
            <span key={copy} className="land-marquee-row">
              {row.map((w, i) => (
                <span key={i} className="font-regional">{w}<i className="land-marquee-dot" /></span>
              ))}
            </span>
          ))}
        </div>
      </div>
      <p className="max-w-2xl text-lg text-text-300">
        Warnings, quotes and payout notices come in your family&apos;s language, Hindi or English, and every one of them
        can be played aloud.
      </p>
    </section>
  );
}

/** Last word, calls to action and the helplines. */
export function Closing({ signedIn }: { signedIn: boolean }) {
  return (
    <footer className="land-section land-closing land-rise">
      <h2 className="land-display text-center">
        Kavach <em className="land-serif text-ember-600">keeps watch.</em>
      </h2>
      <div className="flex flex-wrap justify-center gap-3">
        <Ctas signedIn={signedIn} size="lg" />
      </div>
      <div className="land-foot">
        <span>Lost money to a scam? Report it at cybercrime.gov.in or call 1930.</span>
        <span>Built for Delhi-NCR · DTU Hackathon</span>
      </div>
    </footer>
  );
}
