"use client";

import { createContext, useContext, type ReactNode } from "react";

import type { ApiClient } from "@/lib/apiClient";
import type { UseFamily } from "@/store/familyStore";

/** The API client and list settings the app pages use; tests pass a fake client. */
export interface AppServices {
  api: ApiClient;
  pageSize: number;
  recordMaxSeconds: number;
  useFamily: UseFamily;
}

const ServicesContext = createContext<AppServices | null>(null);

export function ServicesProvider({ value, children }: { value: AppServices; children: ReactNode }) {
  return <ServicesContext.Provider value={value}>{children}</ServicesContext.Provider>;
}

export function useServices(): AppServices {
  const services = useContext(ServicesContext);
  if (!services) throw new Error("useServices must be used inside ServicesProvider");
  return services;
}
