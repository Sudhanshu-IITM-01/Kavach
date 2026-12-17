"use client";

import type { ReactNode } from "react";

import type { UseAuth } from "@/components/AuthGuard";

/** Shows its children only for an authenticated session; otherwise a neutral waiting message. */
export function SignedIn({ useAuth, children }: { useAuth: UseAuth; children: ReactNode }) {
  const status = useAuth((s) => s.status);
  if (status !== "authenticated") {
    return <p className="p-8 text-text-500">Checking your session…</p>;
  }
  return <>{children}</>;
}
