import Image from "next/image";

/** One side's welcome content: copy, floating sun and moon, dunes and grain. Purely decorative. */
const CHIPS = ["Scam Shield", "Weather Cover", "Family wallet"];

const COPY = {
  login: {
    kicker: "Namaskar",
    title: "Welcome back",
    body: "Your family's safety net is on watch: scam calls checked, weather covered, money where you can see it.",
  },
  signup: {
    kicker: "Join in three steps",
    title: "Hello, family",
    body: "Verify your mobile, set a PIN, name your family. Then Kavach keeps watch, in Hindi or English.",
  },
} as const;

export function AuthBrand({ side }: { side: "login" | "signup" }) {
  const copy = COPY[side];
  return (
    <div data-brand={side} className={`auth-brand absolute inset-y-0 w-1/2 overflow-hidden ${side === "login" ? "left-0" : "right-0"}`}>
      <div className="absolute top-8 left-10 flex items-center gap-2">
        <Image src="/logo.svg" alt="" width={28} height={28} />
        <span className="font-display text-lg text-text-100">Kavach</span>
      </div>
      <div className="absolute inset-x-10 top-24">
        <p className="text-xs font-medium tracking-[0.3em] text-text-100/80 uppercase">{copy.kicker}</p>
        <p className="font-display mt-3 text-4xl leading-tight text-text-100 drop-shadow-sm">{copy.title}</p>
        <p className="mt-4 max-w-xs text-sm leading-relaxed text-text-100/85">{copy.body}</p>
        <ul className="mt-6 flex flex-wrap gap-2">
          {CHIPS.map((chip) => (
            <li key={chip} className="rounded-full border border-text-100/25 bg-ink-950/25 px-3 py-1 text-xs text-text-100/90 backdrop-blur-sm">
              {chip}
            </li>
          ))}
        </ul>
      </div>
      <span className="auth-orb auth-orb-sun absolute -right-10 bottom-16 h-44 w-44" />
      <span className="auth-orb auth-orb-moon absolute top-20 right-12 h-12 w-12" />
      <svg aria-hidden viewBox="0 0 600 140" preserveAspectRatio="none" className="absolute inset-x-0 bottom-0 h-28 w-full">
        <path d="M0 140 L0 70 C120 30 230 34 340 66 C440 94 520 86 600 58 L600 140 Z" className="fill-dusk-teal-700/50" />
        <path d="M0 140 L0 100 C150 70 300 80 420 104 C500 118 560 112 600 98 L600 140 Z" className="fill-ink-900" />
      </svg>
    </div>
  );
}
