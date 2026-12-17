"use client";

import { useEffect, useState } from "react";

import type { Rules } from "@/components/info/rules";
import { describeError } from "@/lib/describeError";
import { useServices } from "@/lib/apiContext";

/** The backend's configured product rules (GET /info/rules): null until loaded, with a readable error if that fails. */
export function useRules(): { rules: Rules | null; error: string | null } {
  const { api } = useServices();
  const [rules, setRules] = useState<Rules | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    api
      .get<Rules>("/info/rules")
      .then((r) => live && setRules(r))
      .catch((err: unknown) => live && setError(describeError(err)));
    return () => {
      live = false;
    };
  }, [api]);
  return { rules, error };
}
