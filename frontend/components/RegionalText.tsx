import type { ReactNode } from "react";

/** Odia, Hindi or English text from the backend, rendered with the Noto fonts so the script shows properly. */
export function RegionalText({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <p dir="auto" className={`font-[family-name:var(--font-regional)] leading-relaxed ${className}`}>{children}</p>;
}
