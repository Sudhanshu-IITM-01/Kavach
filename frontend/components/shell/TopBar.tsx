"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useEffect, useRef, useSyncExternalStore } from "react";

import { Icon } from "@/components/shell/icons";
import { titleFor } from "@/components/shell/nav";
import { rupees } from "@/components/ui";
import type { FamilyWithWallet } from "@/types/api";

export function greetingFor(hour: number): string {
  if (hour < 5) return "Good night";
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

const noSubscribe = () => () => undefined;

/** Compact command top bar: greeting, live location status, page title, safety & wallet telemetry pills, and primary CTAs. */
export function TopBar({ family, onLogout }: { family: FamilyWithWallet | null; onLogout: () => void }) {
  const greeting = useSyncExternalStore(noSubscribe, () => greetingFor(new Date().getHours()), () => "Namaskar");
  const bar = useRef<HTMLElement>(null);

  useEffect(() => {
    const el = bar.current;
    if (!el) return;
    const root = document.documentElement;
    const observer = new ResizeObserver(() => root.style.setProperty("--topbar-h", `${el.offsetHeight}px`));
    observer.observe(el);
    return () => {
      observer.disconnect();
      root.style.removeProperty("--topbar-h");
    };
  }, []);

  const today = useSyncExternalStore(
    noSubscribe,
    () => new Date().toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" }),
    () => "",
  );

  return (
    <div className="dash-topbar-wrap sticky top-0 z-20 -mt-4 pt-4">
      <div aria-hidden className="dash-topbar-backdrop"><div className="dash-wash" /></div>
      <header
        ref={bar}
        data-topbar
        className="dash-glass dash-in dash-topbar relative flex flex-wrap items-center justify-between gap-4 rounded-3xl px-5 py-3.5 md:px-6 md:py-4"
        style={{ "--i": 0 } as React.CSSProperties}
      >
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-xs text-text-500">
            <span>
              {greeting}, <span className="font-semibold text-text-100">{family?.name ?? "family"}</span>
            </span>
            {(today || family?.district) && <span aria-hidden>·</span>}
            {family?.district && (
              <span className="inline-flex items-center gap-1.5 font-medium text-dusk-teal-700">
                <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-safe-500" />
                {family.district}
              </span>
            )}
            {today && <span className="hidden sm:inline">· {today}</span>}
          </div>
          <h1 className="font-display mt-0.5 text-2xl tracking-tight text-text-100 md:text-3xl">
            <Suspense fallback="Kavach"><PageTitle /></Suspense>
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {family && (
            <>
              <Link
                href="/shield"
                data-testid="safety-score"
                className="dash-pill hover:border-ember-500/40 hover:bg-ink-900"
              >
                <Icon name="shield" className="h-4 w-4 text-ember-500" />
                <span className="tabular-nums">Safety <b>{family.safety_score}</b></span>
              </Link>
              <Link
                href="/wallet"
                data-testid="wallet-balance"
                className="dash-pill hover:border-dusk-teal-500/40 hover:bg-ink-900"
              >
                <Icon name="wallet" className="h-4 w-4 text-dusk-teal-500" />
                <span className="font-semibold tabular-nums">{rupees(family.wallet_balance)}</span>
              </Link>
            </>
          )}
          <Link
            href="/rescue"
            className="dash-pill border-danger-500/25 bg-danger-500/8 text-danger-500 hover:border-danger-500/50 hover:bg-danger-500/12"
          >
            <Icon name="rescue" className="h-4 w-4" />
            <span className="hidden sm:inline font-semibold">1930</span>
          </Link>
          <Link href="/shield" className="dash-cta">
            <Icon name="phone" className="h-4 w-4" />Check a call
          </Link>
          <button type="button" onClick={onLogout} className="dash-pill lg:hidden" aria-label="Log out">
            <Icon name="logout" className="h-4 w-4" />
          </button>
        </div>
      </header>
    </div>
  );
}

function PageTitle() {
  return <>{titleFor(usePathname())}</>;
}
