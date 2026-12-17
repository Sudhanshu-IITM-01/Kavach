"use client";

import type { ReactNode } from "react";

import { AppShell } from "@/components/AppShell";
import { AuthGuard } from "@/components/AuthGuard";
import { ServicesProvider, type AppServices } from "@/lib/apiContext";
import { api, config, useAuthStore, useFamilyStore } from "@/lib/session";

const services: AppServices = {
  api,
  pageSize: config.pageSize,
  recordMaxSeconds: config.recordMaxSeconds,
  useFamily: useFamilyStore,
};

export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <AuthGuard useAuth={useAuthStore} loginPath="/login">
      <ServicesProvider value={services}>
        <AppShell>{children}</AppShell>
      </ServicesProvider>
    </AuthGuard>
  );
}
