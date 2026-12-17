import type { RedFlag } from "@/types/api";

/** The caller's own words that gave them away, highlighted, each with the reason. */
export function RedFlagList({ flags }: { flags: RedFlag[] }) {
  if (flags.length === 0) return <p className="text-sm text-text-500">No red flags found.</p>;
  return (
    <ul className="flex flex-col gap-3">
      {flags.map((flag, i) => (
        <li key={i} className="border-l-2 border-danger-500 pl-3">
          <mark className="bg-danger-500/15 font-[family-name:var(--font-regional)] text-text-100">
            “{flag.quote}”
          </mark>
          <p dir="auto" className="mt-1 font-[family-name:var(--font-regional)] text-sm text-text-300">
            {flag.reason}
          </p>
        </li>
      ))}
    </ul>
  );
}
