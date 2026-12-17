"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { CallResult } from "@/components/CallResult";
import { linkClass } from "@/components/ui";
import { describeError } from "@/lib/describeError";
import { useServices } from "@/lib/apiContext";
import type { CallDetail } from "@/types/api";

/** One past Scam Shield check, opened from the history list. */
export function CallScreen({ id }: { id: string }) {
  const { api } = useServices();
  const [call, setCall] = useState<CallDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    api
      .get<CallDetail>(`/calls/${encodeURIComponent(id)}`)
      .then(setCall)
      .catch((err: unknown) => setError(describeError(err)));
  }, [api, id]);
  return (
    <div className="flex flex-col gap-4">
      <Link href="/shield" className={linkClass}>
        ← Scam Shield
      </Link>
      {error && <p className="text-danger-500">{error}</p>}
      {!error && !call && <p className="text-text-500">Loading…</p>}
      {call && <CallResult call={call} />}
    </div>
  );
}
