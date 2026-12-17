import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";

import { riskBars } from "@/components/dash/riskBars";
import { Icon, type IconName } from "@/components/shell/icons";
import type { CallSummary } from "@/types/api";

/** Staggered rise-in order for a dashboard card. */
export const order = (i: number) => ({ "--i": i }) as CSSProperties;

const KPI_ACCENT = {
  ember: "border-ember-500/25 bg-ember-500/10 text-ember-600",
  teal: "border-dusk-teal-500/25 bg-dusk-teal-500/10 text-dusk-teal-700",
  safe: "border-safe-500/25 bg-safe-500/10 text-safe-500",
  neutral: "border-line-700 bg-ink-850 text-text-300",
} as const;

export function StatTile({
  label,
  value,
  hint,
  href,
  featured = false,
  icon,
  accent = "neutral",
  i,
}: {
  label: string;
  value: string;
  hint: ReactNode;
  href?: string;
  featured?: boolean;
  icon?: IconName;
  accent?: keyof typeof KPI_ACCENT;
  i: number;
}) {
  return (
    <section
      className={`dash-card dash-in ${href ? "dash-lift" : ""} flex flex-col justify-between gap-3 p-5 ${featured ? "dash-featured" : ""}`}
      style={order(i)}
    >
      <header className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          {icon && (
            <span aria-hidden className={`dash-kpi-icon ${KPI_ACCENT[accent]}`}>
              <Icon name={icon} className="h-4 w-4" />
            </span>
          )}
          <h2 className="text-sm font-medium text-text-300">{label}</h2>
        </div>
        {href && (
          <Link href={href} aria-label={`Open ${label}`} className="dash-arrow">
            <Icon name="arrow" className="h-4 w-4" />
          </Link>
        )}
      </header>
      <p className="font-display text-4xl tracking-tight tabular-nums text-text-100">{value}</p>
      <div className="text-xs leading-relaxed text-text-300">{hint}</div>
    </section>
  );
}

export function Card({ title, more, i, className = "", children }: {
  title: string; more?: string; i: number; className?: string; children: ReactNode;
}) {
  return (
    <section className={`dash-card dash-in flex flex-col gap-4 p-5 ${className}`} style={order(i)}>
      <header className="flex items-center justify-between gap-2">
        <h2 className="font-display text-base font-semibold text-text-100">{title}</h2>
        {more && <Link href={more} className="dash-chip">See all</Link>}
      </header>
      {children}
    </section>
  );
}

const BAR_TONE = { scam: "dash-bar-scam", suspicious: "dash-bar-warn", safe: "dash-bar-safe" } as const;
const timeLabel = (iso: string) =>
  new Date(iso).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: false });

/** One pill per recent call, as tall as its scam probability: solid gradient for scams, hatched teal for safe calls. */
export function RiskBars({ calls }: { calls: CallSummary[] }) {
  const bars = riskBars(calls, timeLabel);
  return (
    <div className="flex h-44 items-end justify-between gap-2 rounded-2xl border border-line-700/70 bg-ink-850/70 px-3 pt-6 pb-2" role="list" aria-label="Scam risk of recent calls">
      {bars.map((bar, n) => (
        <div
          key={bar.id}
          role="listitem"
          className="group relative flex h-full flex-1 flex-col items-center justify-end gap-2"
          aria-label={`${bar.verdict}, ${bar.height}% risk`}
        >
          <span className="dash-tip dash-tip-up">{bar.height}% · {bar.verdict}</span>
          <span className={`dash-bar ${BAR_TONE[bar.verdict]}`} style={{ height: `${bar.height}%`, "--i": n } as CSSProperties} />
          <span className="text-[10px] font-medium tabular-nums text-text-500">{bar.label}</span>
        </div>
      ))}
    </div>
  );
}
