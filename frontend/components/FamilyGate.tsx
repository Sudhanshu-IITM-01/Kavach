"use client";

import type { ReactNode } from "react";

import { useServices } from "@/lib/apiContext";
import { useAuthStore } from "@/lib/session";

/** Shows a page once the session and the family (with members and wallet) are loaded. */
export function FamilyGate({ children }: { children: ReactNode }) {
  const { useFamily } = useServices();
  const status = useAuthStore((s) => s.status);
  const family = useFamily((s) => s.family);
  if (status !== "authenticated" || !family) return <p className="text-text-500">Loading your family…</p>;
  return <>{children}</>;
}
