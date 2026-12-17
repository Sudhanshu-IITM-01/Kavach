"use client";

import { useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";

import { FamilyRail } from "@/components/shell/FamilyRail";
import { BottomDock, SideRail } from "@/components/shell/SideRail";
import { TopBar } from "@/components/shell/TopBar";
import { useServices } from "@/lib/apiContext";
import { useAuthStore } from "@/lib/session";
import { useUiStore } from "@/store/uiStore";

export { NAV } from "@/components/shell/nav";

/** Floating side rail, glass top bar and the page, over a slow dusk wash. Loads the family once signed in. */
export function AppShell({ children }: { children: ReactNode }) {
  const router = useRouter();
  const { useFamily } = useServices();
  const familyId = useAuthStore((s) => s.family?.id ?? null);
  const logout = useAuthStore((s) => s.logout);
  const family = useFamily((s) => s.family);
  const members = useFamily((s) => s.members);
  const load = useFamily((s) => s.load);
  const notifyError = useUiStore((s) => s.notifyError);

  useEffect(() => {
    if (familyId !== null) load(familyId).catch(notifyError);
  }, [familyId, load, notifyError]);

  async function onLogout() {
    await logout().catch(() => undefined);
    router.replace("/login");
  }

  return (
    <div className="dash-bg relative min-h-screen bg-ink-950">
      <div aria-hidden className="dash-wash" />
      <SideRail onLogout={onLogout} />
      <FamilyRail members={members} />
      <div className="relative mx-auto flex max-w-6xl flex-col gap-6 px-4 pb-28 pt-4 lg:pb-10 lg:pl-28 lg:pr-6 2xl:max-w-7xl 2xl:pr-28">
        <TopBar family={family} onLogout={onLogout} />
        <main className="dash-page">{children}</main>
      </div>
      <BottomDock />
    </div>
  );
}
