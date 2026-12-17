/** Toasts. Errors are shown by message only; codes, request ids and payloads never reach the screen. */
import { create } from "zustand";

import { describeError } from "@/lib/describeError";

export type ToastKind = "error" | "success";

export interface Toast {
  id: number;
  kind: ToastKind;
  message: string;
}

interface UiState {
  toasts: Toast[];
  notify: (kind: ToastKind, message: string) => void;
  notifyError: (err: unknown) => void;
  dismiss: (id: number) => void;
}

let nextId = 1;

export const useUiStore = create<UiState>()((set, get) => ({
  toasts: [],
  notify: (kind, message) => set({ toasts: [...get().toasts, { id: nextId++, kind, message }] }),
  notifyError: (err) => get().notify("error", describeError(err)),
  dismiss: (id) => set({ toasts: get().toasts.filter((t) => t.id !== id) }),
}));
