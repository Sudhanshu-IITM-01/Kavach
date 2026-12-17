import Link from "next/link";

/** The two calls to action, which become one when a session is already open. */
export function Ctas({ signedIn, size = "md" }: { signedIn: boolean; size?: "md" | "lg" }) {
  const big = size === "lg" ? "land-cta-lg" : "";
  if (signedIn) {
    return (
      <Link href="/home" className={`land-cta ${big}`}>
        Open your dashboard
      </Link>
    );
  }
  return (
    <>
      <Link href="/signup" className={`land-cta ${big}`}>
        Get started
      </Link>
      <Link href="/login" className={`land-ghost ${big}`}>
        Log in
      </Link>
    </>
  );
}

const LINKS = [
  { href: "#call", label: "The call" },
  { href: "#storm", label: "The storm" },
  { href: "#how", label: "How it works" },
  { href: "#languages", label: "Languages" },
] as const;

/** Floating glass pill: logo, chapter links, and the calls to action. */
export function LandingNav({ signedIn }: { signedIn: boolean }) {
  return (
    <header className="land-nav">
      <a href="#top" className="flex items-center gap-2" aria-label="Kavach, back to top">
        {/* eslint-disable-next-line @next/next/no-img-element -- a 1 kB static SVG */}
        <img src="/logo.svg" alt="" width={28} height={28} />
        <span className="font-semibold tracking-tight text-text-100">Kavach</span>
      </a>
      <nav aria-label="Sections" className="hidden md:block">
        <ul className="flex items-center gap-6 text-sm text-text-300">
          {LINKS.map((l) => (
            <li key={l.href}>
              <a href={l.href} className="land-link">{l.label}</a>
            </li>
          ))}
        </ul>
      </nav>
      <div className="flex items-center gap-2">
        <Ctas signedIn={signedIn} />
      </div>
    </header>
  );
}
