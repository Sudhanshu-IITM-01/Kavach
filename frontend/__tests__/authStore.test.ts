import { describe, expect, it, vi } from "vitest";

import type { AuthApi } from "@/lib/authApi";
import { createAuthStore } from "@/store/authStore";
import type { MeResponse } from "@/types/api";

const me: MeResponse = {
  user: { id: 1, name: "Sabitri", phone: "+919000000001", phone_verified: true, family_id: 7 },
  family: { id: 7, name: "Behera", district: "Puri", preferred_language: "hi", safety_score: 0, created_at: "" },
};

function fakeApi(overrides: Partial<AuthApi> = {}): AuthApi {
  return {
    register: vi.fn().mockResolvedValue({ access_token: "a1", token_type: "bearer", user: me.user }),
    login: vi.fn().mockResolvedValue({ access_token: "a1", token_type: "bearer", user: me.user }),
    refresh: vi.fn().mockResolvedValue({ access_token: "a2", token_type: "bearer" }),
    logout: vi.fn().mockResolvedValue(undefined),
    me: vi.fn().mockResolvedValue(me),
    ...overrides,
  };
}

describe("authStore", () => {
  it("login loads the user and family", async () => {
    const store = createAuthStore(fakeApi());
    await store.getState().login({ phone: "+919000000001", pin: "1234" });
    expect(store.getState()).toMatchObject({ status: "authenticated", accessToken: "a1", family: me.family });
  });

  it("login failure leaves the session unknown and rethrows", async () => {
    const store = createAuthStore(fakeApi({ login: vi.fn().mockRejectedValue(new Error("no")) }));
    await expect(store.getState().login({ phone: "+91", pin: "1" })).rejects.toThrow("no");
    expect(store.getState().status).toBe("unknown");
  });

  it("bootstrap restores the session from the refresh cookie", async () => {
    const api = fakeApi();
    const store = createAuthStore(api);
    await store.getState().bootstrap();
    expect(store.getState()).toMatchObject({ status: "authenticated", accessToken: "a2" });
    expect(api.me).toHaveBeenCalledWith("a2");
  });

  it("bootstrap without a valid cookie signs out", async () => {
    const store = createAuthStore(fakeApi({ refresh: vi.fn().mockRejectedValue(new Error("401")) }));
    await store.getState().bootstrap();
    expect(store.getState()).toMatchObject({ status: "anonymous", user: null, accessToken: null });
  });

  it("concurrent refreshes share one request", async () => {
    const api = fakeApi();
    const store = createAuthStore(api);
    const [a, b] = await Promise.all([store.getState().refresh(), store.getState().refresh()]);
    expect([a, b]).toEqual(["a2", "a2"]);
    expect(api.refresh).toHaveBeenCalledTimes(1);
  });

  it("logout clears the session even if the request fails", async () => {
    const store = createAuthStore(fakeApi({ logout: vi.fn().mockRejectedValue(new Error("down")) }));
    await store.getState().login({ phone: "+919000000001", pin: "1234" });
    await expect(store.getState().logout()).rejects.toThrow("down");
    expect(store.getState()).toMatchObject({ status: "anonymous", accessToken: null, user: null });
  });
});
