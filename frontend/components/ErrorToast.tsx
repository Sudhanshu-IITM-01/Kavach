"use client";

import { useEffect } from "react";

import { useUiStore } from "@/store/uiStore";

const TOAST_MS = 6000;

/** Bottom-right toasts; each closes itself after a few seconds or on click. */
export function ErrorToast() {
  const toasts = useUiStore((s) => s.toasts);
  const dismiss = useUiStore((s) => s.dismiss);

  useEffect(() => {
    const timers = toasts.map((t) => setTimeout(() => dismiss(t.id), TOAST_MS));
    return () => timers.forEach(clearTimeout);
  }, [toasts, dismiss]);

  return (
    <div aria-live="polite" className="fixed bottom-4 right-4 z-50 flex w-80 flex-col gap-2">
      {toasts.map((t) => (
        <button
          key={t.id}
          type="button"
          role={t.kind === "error" ? "alert" : "status"}
          onClick={() => dismiss(t.id)}
          className={`rounded-2xl border bg-ink-850 px-4 py-3 text-left text-sm text-text-100 ${
            t.kind === "error" ? "border-danger-500" : "border-safe-500"
          }`}
        >
          {t.message}
        </button>
      ))}
    </div>
  );
}
