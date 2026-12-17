"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { perilIcon } from "@/components/cover/perils";
import { Card, RiskBars, StatTile, order } from "@/components/dash/parts";
import { heardIn } from "@/components/info/rules";
import { useRules } from "@/components/info/useRules";
import { PERIL_LABEL } from "@/components/QuoteCard";
import { initials } from "@/components/shell/FamilyRail";
import { Icon } from "@/components/shell/icons";
import { StatusBadge, VERDICT_TONE } from "@/components/StatusBadge";
import { usePaged } from "@/components/usePaged";
import { linkClass, mutedClass, rupees, shortDate } from "@/components/ui";
import { useServices } from "@/lib/apiContext";
import type { CallSummary, Payout, Policy } from "@/types/api";

const isLocalDemo = process.env.NEXT_PUBLIC_LOCAL_DEMO === "true";

interface LiveReading {
  aqi: number;
  temperature_c: number | null;
  precipitation_mm: number;
}

/** Bento dashboard: KPI strip, recent call risk, obsidian Scam Shield + 1930 Rescue command card,
 *  payouts, live weather status, family roster, active cover and latest calls. */
export function HomeScreen() {
  const { useFamily } = useServices();
  const { rules } = useRules();
  const family = useFamily((s) => s.family);
  const members = useFamily((s) => s.members);
  const active = usePaged<Policy>("/policies", "status=active");
  const calls = usePaged<CallSummary>("/calls");
  const payouts = usePaged<Payout>("/payouts");
  const scams = usePaged<CallSummary>("/calls", "verdict=scam");
  const quoted = usePaged<Policy>("/policies", "status=quoted");
  const paid = usePaged<Policy>("/policies", "status=paid");
  const [live, setLive] = useState<LiveReading | null>(null);

  useEffect(() => {
    if (!isLocalDemo || !family?.district) return;
    let alive = true;
    fetch(`/api/local/weather?district=${encodeURIComponent(family.district)}`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data: LiveReading | null) => {
        if (alive && data && typeof data.aqi === "number") setLive(data);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [family?.district]);

  if (!family) return null;
  const total = (p: { data: { total: number } | null }) => p.data?.total ?? 0;

  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
      <StatTile
        i={1}
        featured
        icon="shield"
        accent="ember"
        label="Safety score"
        value={String(family.safety_score)}
        href="/shield"
        hint="Rises each time a scam is caught; lowers premiums."
      />
      <StatTile
        i={2}
        icon="wallet"
        accent="teal"
        label="Wallet"
        value={rupees(family.wallet_balance)}
        href="/wallet"
        hint="Top up or see payouts"
      />
      <StatTile
        i={3}
        icon="family"
        accent="neutral"
        label="Members"
        value={String(members.length)}
        href="/family"
        hint={members.length ? "Manage family" : "Add a member to start"}
      />
      <StatTile
        i={4}
        icon="cover"
        accent="safe"
        label="Active cover"
        value={String(active.data?.total ?? 0)}
        href="/cover"
        hint={`${total(paid)} paid out · ${total(quoted)} quotes waiting`}
      />

      <Card i={5} title="Recent call risk" more="/shield" className="md:col-span-2">
        {calls.data?.items.length ? (
          <>
            <RiskBars calls={calls.data.items} />
            <p className="flex flex-wrap items-center gap-4 text-xs text-text-300">
              <Legend tone="dash-bar-scam" label="Scam" />
              <Legend tone="dash-bar-warn" label="Suspicious" />
              <Legend tone="dash-bar-safe" label="Safe" />
              <span className="ml-auto font-medium text-text-100">{total(scams)} scams caught in {total(calls)} checks</span>
            </p>
          </>
        ) : (
          <p className={mutedClass}>No calls checked yet.</p>
        )}
      </Card>

      <section className="dash-card dash-in dash-command flex flex-col justify-between gap-4 p-5" style={order(6)}>
        <div>
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-ember-300/35 bg-ember-500/20 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-ember-300">
              <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-ember-300" />
              Live Shield
            </span>
            <Icon name="radar" className="h-4 w-4 text-ember-300" />
          </div>
          <h2 className="font-display mt-3 text-xl font-semibold text-ink-900">Got a strange call?</h2>
          <p className="mt-2 text-sm leading-relaxed text-ink-900/80">
            Record or upload it. Kavach listens for scam signs{rules && ` in ${heardIn(rules)}`} and warns the family.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/shield" className="dash-cta flex-1 justify-center">
            <Icon name="phone" className="h-4 w-4" />Check a call
          </Link>
          <Link
            href="/rescue"
            className="inline-flex items-center justify-center gap-1.5 rounded-full border border-ink-900/20 bg-ink-900/10 px-3.5 py-2 text-sm font-semibold text-ink-900 transition-colors hover:bg-ink-900/20"
          >
            <Icon name="rescue" className="h-4 w-4 text-ember-300" />
            1930 Rescue
          </Link>
        </div>
      </section>

      <Card i={7} title="Latest payouts" more="/wallet">
        {payouts.data?.items.length ? (
          <ul className="flex flex-col gap-2">
            {payouts.data.items.slice(0, 4).map((p) => (
              <li key={p.id} className="flex items-center justify-between rounded-xl bg-ink-850/75 px-3 py-2">
                <span className="font-display font-semibold tabular-nums text-safe-500">+{rupees(p.amount)}</span>
                <span className="text-xs text-text-500">{shortDate(p.created_at)}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className={mutedClass}>No payouts yet.</p>
        )}
      </Card>

      <Card i={8} title="Family" more="/family" className="md:col-span-2">
        {members.length ? (
          <ul className="flex flex-col gap-2">
            {members.slice(0, 4).map((m) => (
              <li key={m.id} className="flex items-center gap-3 rounded-2xl border border-line-700/70 bg-ink-850/55 px-3 py-2.5">
                <span className={`dash-avatar flex-none ${m.role === "elder" ? "dash-avatar-elder" : "dash-avatar-earner"}`}>
                  {initials(m.name)}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium text-text-100">{m.name}</span>
                  <span className="block truncate text-xs text-text-500">
                    {m.occupation ?? (m.role === "elder" ? "Protected from scam calls" : "Earner")}
                  </span>
                </span>
                <span className="dash-chip capitalize">{m.role}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className={mutedClass}>
            No members yet. <Link href="/family" className={linkClass}>Add one</Link>
          </p>
        )}
      </Card>

      <Card i={9} title="Active cover" more="/cover">
        {live && (
          <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-dusk-teal-500/20 bg-dusk-teal-500/8 px-2.5 py-1.5 text-xs text-dusk-teal-700">
            <span className="font-semibold">{family.district}:</span>
            <span className="tabular-nums">AQI {live.aqi}</span>
            <span aria-hidden>·</span>
            <span className="tabular-nums">{live.temperature_c ?? "–"}°C</span>
            <span aria-hidden>·</span>
            <span className="tabular-nums">{live.precipitation_mm} mm</span>
          </div>
        )}
        {active.data?.items.length ? (
          <ul className="flex flex-col gap-2">
            {active.data.items.slice(0, 3).map((p) => (
              <li key={p.id} className="flex items-center justify-between gap-2 rounded-xl bg-ink-850/75 px-3 py-2 text-sm">
                <span className="flex items-center gap-2 font-medium text-text-100">
                  <Icon name={perilIcon(p.peril)} className="h-4 w-4 text-ember-600" />
                  {PERIL_LABEL[p.peril] ?? p.peril}
                </span>
                <span className="font-semibold tabular-nums text-text-300">{rupees(p.coverage_amount)}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className={mutedClass}>No active cover.</p>
        )}
      </Card>

      <Card i={10} title="Latest calls" more="/shield">
        {calls.data?.items.length ? (
          <ul className="flex flex-col gap-1.5">
            {calls.data.items.slice(0, 4).map((c) => (
              <li key={c.id}>
                <Link
                  href={`/shield/${c.id}`}
                  className="shield-row flex items-center justify-between gap-2"
                >
                  <span className={mutedClass}>{shortDate(c.created_at)}</span>
                  <StatusBadge tone={VERDICT_TONE[c.verdict]} label={c.verdict} />
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className={mutedClass}>No calls checked yet.</p>
        )}
      </Card>
    </div>
  );
}

function Legend({ tone, label }: { tone: string; label: string }) {
  return <span className="flex items-center gap-1.5"><span className={`dash-dot ${tone}`} />{label}</span>;
}
