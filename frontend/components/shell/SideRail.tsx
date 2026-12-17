"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";

import { Icon } from "@/components/shell/icons";
import { isActive, NAV } from "@/components/shell/nav";

/**
 * Floating rail on wide screens. Narrow (icons only) at rest; on hover or keyboard focus it widens to the right over
 * the page and each icon's name slides in beside it. A floating dock at the bottom on phones.
 */
export function SideRail({ onLogout }: { onLogout: () => void }) {
  return (
    <nav aria-label="Sections" data-rail className="dash-glass dash-rail fixed inset-y-4 left-4 z-40 hidden flex-col justify-between rounded-3xl py-4 lg:flex">
      <Link href="/home" className="dash-rail-row">
        <span className="dash-rail-icon"><Image src="/logo.svg" alt="" width={30} height={30} priority /></span>
        <span className="dash-rail-label font-display text-lg text-text-100">Kavach</span>
      </Link>
      <Suspense fallback={<Items pathname={null} vertical />}>
        <CurrentItems vertical />
      </Suspense>
      <button type="button" onClick={onLogout} className="dash-rail-row">
        <span className="dash-rail-icon"><Icon name="logout" /></span>
        <span className="dash-rail-label">Log out</span>
      </button>
    </nav>
  );
}

export function BottomDock() {
  return (
    <nav aria-label="Sections" className="dash-glass fixed inset-x-4 bottom-4 z-30 rounded-full px-2 py-2 lg:hidden">
      <Suspense fallback={<Items pathname={null} vertical={false} />}>
        <CurrentItems vertical={false} />
      </Suspense>
    </nav>
  );
}

/** The current path is only known at request time, so the highlighted item streams in behind Suspense. */
function CurrentItems({ vertical }: { vertical: boolean }) {
  return <Items pathname={usePathname()} vertical={vertical} />;
}

function Items({ pathname, vertical }: { pathname: string | null; vertical: boolean }) {
  return (
    <ul className={vertical ? "flex flex-col gap-2" : "flex items-center justify-around"}>
      {NAV.map((item) => {
        const active = isActive(pathname, item.href);
        const current = active ? "page" : undefined;
        return (
          <li key={item.href}>
            {vertical ? (
              <Link href={item.href} aria-current={current} className={`dash-rail-row ${active ? "dash-rail-active" : ""}`}>
                <span className="dash-rail-icon"><Icon name={item.icon} /></span>
                <span className="dash-rail-label">{item.label}</span>
              </Link>
            ) : (
              <Link href={item.href} aria-current={current} aria-label={item.label}
                className={`dash-rail-item ${active ? "dash-rail-active" : ""}`}>
                <Icon name={item.icon} />
              </Link>
            )}
          </li>
        );
      })}
    </ul>
  );
}
