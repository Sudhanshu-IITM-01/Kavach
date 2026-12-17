"use client";

import { useEffect, useState } from "react";

import { perilIcon } from "@/components/cover/perils";
import { PERIL_LABEL } from "@/components/QuoteCard";
import { Icon } from "@/components/shell/icons";
import { mutedClass, rupees, secondaryButtonClass } from "@/components/ui";
import { ApiError } from "@/lib/apiClient";
import { useServices } from "@/lib/apiContext";
import { useUiStore } from "@/store/uiStore";
import type { TriggerResult } from "@/types/api";

const PERILS = ["severe_aqi", "heavy_rain", "heatwave"] as const;
const THRESHOLD_META: Record<(typeof PERILS)[number], { max: number; unit: string }> = {
  severe_aqi: { max: 400, unit: "AQI" },
  heavy_rain: { max: 64.5, unit: "mm" },
  heatwave: { max: 43, unit: "°C" },
};
const isLocalDemo = process.env.NEXT_PUBLIC_LOCAL_DEMO === "true";

interface LiveReading {
  aqi: number;
  temperature_c: number | null;
  precipitation_mm: number;
}

/** Weather lab: live Open-Meteo telemetry with trigger threshold bar, plus check or simulate a payout. */
export function DemoPanel({ district, onPaid }: { district: string; onPaid: () => void }) {
  const { api } = useServices();
  const notify = useUiStore((s) => s.notify);
  const notifyError = useUiStore((s) => s.notifyError);
  const [peril, setPeril] = useState<(typeof PERILS)[number]>("severe_aqi");
  const [busy, setBusy] = useState(false);
  const [disabled, setDisabled] = useState(false);
  const [result, setResult] = useState<TriggerResult | null>(null);
  const [live, setLive] = useState<LiveReading | null>(null);

  useEffect(() => {
    if (!isLocalDemo) return;
    let active = true;
    fetch(`/api/local/weather?district=${encodeURIComponent(district)}`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data: LiveReading | null) => {
        if (active && data && typeof data.aqi === "number") setLive(data);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [district]);

  async function runTrigger(endpoint: "/triggers/simulate" | "/triggers/check") {
    setBusy(true);
    try {
      const r = await api.post<TriggerResult>(endpoint, { district, peril });
      setResult(r);
      if (r.payouts.length > 0) onPaid();
    } catch (err) {
      if (err instanceof ApiError && err.code === "TRIGGER_SIMULATION_DISABLED") setDisabled(true);
      else notifyError(err);
    } finally {
      setBusy(false);
    }
  }

  async function resetDemo() {
    setBusy(true);
    try {
      await api.post("/demo/reset", {});
      setResult(null);
      onPaid();
      notify("success", "Demo data reset to defaults.");
    } catch (err) {
      notifyError(err);
    } finally {
      setBusy(false);
    }
  }

  if (disabled) return null;
  const paid = result?.payouts.reduce((sum, p) => sum + p.amount, 0) ?? 0;
  const currentReading = live
    ? peril === "severe_aqi"
      ? live.aqi
      : peril === "heatwave"
        ? (live.temperature_c ?? 0)
        : live.precipitation_mm
    : null;
  const meta = THRESHOLD_META[peril];
  const pct = currentReading === null ? 0 : Math.min(100, Math.max(4, Math.round((currentReading / meta.max) * 100)));

  return (
    <section data-testid="demo-panel" className="dash-card demo-lab flex flex-col gap-4 p-5">
      <header className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="h-2 w-2 rounded-full bg-info-500" aria-hidden />
          <h2 className="font-display text-base font-semibold text-text-100">Weather lab</h2>
        </div>
        <div className="flex items-center gap-1.5">
          {isLocalDemo && (
            <button type="button" disabled={busy} onClick={() => void resetDemo()} className="dash-chip">
              Reset demo
            </button>
          )}
          <span className="dash-chip">{live ? "Live + Demo" : "Demo"}</span>
        </div>
      </header>

      <p className={mutedClass}>Check real live Open-Meteo readings in {district}, or simulate an extreme spike for your demo.</p>

      {live && (
        <div className="flex flex-col gap-2.5 rounded-2xl border border-line-700 bg-ink-850/90 p-3">
          <div className="flex flex-wrap gap-2 text-xs">
            <span className="dash-pill bg-ink-900">Live AQI: <b className="tabular-nums text-text-100">{live.aqi}</b></span>
            <span className="dash-pill bg-ink-900">Temp: <b className="tabular-nums text-text-100">{live.temperature_c ?? "–"}°C</b></span>
            <span className="dash-pill bg-ink-900">Rain: <b className="tabular-nums text-text-100">{live.precipitation_mm} mm</b></span>
          </div>
          {currentReading !== null && (
            <div className="flex flex-col gap-1">
              <div className="flex items-center justify-between text-[11px] text-text-500">
                <span>{PERIL_LABEL[peril]} meter</span>
                <span className="tabular-nums font-medium text-text-300">
                  {currentReading} / {meta.max} {meta.unit} trigger
                </span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-ink-800">
                <div
                  className="h-full rounded-full bg-info-500 transition-all"
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>
          )}
        </div>
      )}

      <div role="radiogroup" aria-label="Event" className="grid grid-cols-3 gap-2">
        {PERILS.map((p) => (
          <button
            key={p}
            type="button"
            role="radio"
            aria-checked={peril === p}
            onClick={() => setPeril(p)}
            className={`demo-peril ${peril === p ? "demo-peril-on" : ""}`}
          >
            <Icon name={perilIcon(p)} className="h-5 w-5" />
            <span className="text-xs">{PERIL_LABEL[p]}</span>
          </button>
        ))}
      </div>

      <div className="flex flex-wrap gap-2">
        <button type="button" className={`${secondaryButtonClass} flex-1`} disabled={busy} onClick={() => void runTrigger("/triggers/simulate")}>
          {busy ? "Checking…" : `Simulate ${PERIL_LABEL[peril].toLowerCase()}`}
        </button>
        {isLocalDemo && (
          <button type="button" className={secondaryButtonClass} disabled={busy} onClick={() => void runTrigger("/triggers/check")}>
            Check live reading
          </button>
        )}
      </div>

      {result && (
        <p
          role="status"
          className={`rounded-xl border px-3 py-2.5 text-sm ${
            result.payouts.length > 0
              ? "border-safe-500/30 bg-safe-500/10 text-safe-500"
              : "border-line-700 bg-ink-850 text-text-300"
          }`}
        >
          {result.value} {result.unit} recorded ({result.source === "open_meteo" ? "live Open-Meteo" : "simulated"}, trigger {result.threshold} {result.unit}).{" "}
          {result.payouts.length > 0
            ? `Paid ${rupees(paid)} to ${result.payouts.length} ${result.payouts.length === 1 ? "policy" : "policies"}.`
            : result.met
              ? "No active cover here for this event, so nothing was paid."
              : "Threshold not crossed yet, so no payout triggered."}
        </p>
      )}
    </section>
  );
}
