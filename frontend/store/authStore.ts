/** Session state, kept in memory only. A reload restores it through the httpOnly refresh cookie (bootstrap). */
import { create } from "zustand";

import type { AuthApi } from "@/lib/authApi";
import type { AuthResponse, AuthUser, Family, LoginRequest, RegisterRequest } from "@/types/api";

export type AuthStatus = "unknown" | "authenticated" | "anonymous";

export interface AuthState {
  status: AuthStatus;
  user: AuthUser | null;
  family: Family | null;
  accessToken: string | null;
  bootstrap: () => Promise<void>;
  register: (body: RegisterRequest) => Promise<void>;
  login: (body: LoginRequest) => Promise<void>;
  refresh: () => Promise<string | null>;
  logout: () => Promise<void>;
}

const SIGNED_OUT = { status: "anonymous" as const, user: null, family: null, accessToken: null };

export function createAuthStore(api: AuthApi) {
  let inFlightRefresh: Promise<string | null> | null = null;

  return create<AuthState>()((set, get) => {
    async function startSession(accessToken: string): Promise<void> {
      const me = await api.me(accessToken);
      set({ status: "authenticated", user: me.user, family: me.family, accessToken });
    }

    async function signIn(call: () => Promise<AuthResponse>): Promise<void> {
      const response = await call();
      await startSession(response.access_token);
    }

    return {
      status: "unknown",
      user: null,
      family: null,
      accessToken: null,

      bootstrap: async () => {
        if (get().status !== "unknown") return;
        const token = await get().refresh();
        if (token) await startSession(token).catch(() => set(SIGNED_OUT));
      },

      register: (body) => signIn(() => api.register(body)),
      login: (body) => signIn(() => api.login(body)),

      refresh: () => {
        // One refresh at a time: concurrent callers share the same rotation.
        inFlightRefresh ??= api
          .refresh()
          .then((r) => {
            set({ accessToken: r.access_token });
            return r.access_token;
          })
          .catch(() => {
            set(SIGNED_OUT);
            return null;
          })
          .finally(() => {
            inFlightRefresh = null;
          });
        return inFlightRefresh;
      },

      logout: async () => {
        try {
          await api.logout();
        } finally {
          set(SIGNED_OUT);
        }
      },
    };
  });
}
