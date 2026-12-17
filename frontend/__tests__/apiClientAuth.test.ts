import { describe, expect, it, vi } from "vitest";

import { ApiError, createApiClient } from "@/lib/apiClient";

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
const expired = () => json(401, { error: { code: "AUTH_TOKEN_EXPIRED", message: "x", request_id: "r" } });

function headersOf(call: unknown[]): Record<string, string> {
  return (call[1] as RequestInit).headers as Record<string, string>;
}

describe("apiClient with auth", () => {
  it("sends cookies and the bearer token", async () => {
    const fetchImpl = vi.fn().mockResolvedValue(json(200, {}));
    const api = createApiClient("http://api.test", fetchImpl, {
      getAccessToken: () => "tok",
      refreshAccessToken: vi.fn(),
    });
    await api.get("/x");
    expect(fetchImpl.mock.calls[0][1]).toMatchObject({ credentials: "include", cache: "no-store" });
    expect(headersOf(fetchImpl.mock.calls[0]).Authorization).toBe("Bearer tok");
  });

  it("refreshes once on AUTH_TOKEN_EXPIRED and retries with the new token", async () => {
    const fetchImpl = vi.fn().mockResolvedValueOnce(expired()).mockResolvedValueOnce(json(200, { ok: true }));
    const refreshAccessToken = vi.fn().mockResolvedValue("fresh");
    const api = createApiClient("http://api.test", fetchImpl, { getAccessToken: () => "old", refreshAccessToken });
    await expect(api.get("/x")).resolves.toEqual({ ok: true });
    expect(refreshAccessToken).toHaveBeenCalledTimes(1);
    expect(headersOf(fetchImpl.mock.calls[1]).Authorization).toBe("Bearer fresh");
  });

  it("fails with the original error when refresh gives no token", async () => {
    const api = createApiClient("http://api.test", vi.fn().mockResolvedValue(expired()), {
      getAccessToken: () => "old",
      refreshAccessToken: vi.fn().mockResolvedValue(null),
    });
    const err = (await api.get("/x").catch((e) => e)) as ApiError;
    expect(err.code).toBe("AUTH_TOKEN_EXPIRED");
  });

  it("does not refresh for other errors", async () => {
    const refreshAccessToken = vi.fn();
    const body = { error: { code: "AUTH_FORBIDDEN", message: "x", request_id: "r" } };
    const api = createApiClient("http://api.test", vi.fn().mockResolvedValue(json(403, body)), {
      getAccessToken: () => "tok",
      refreshAccessToken,
    });
    await expect(api.get("/x")).rejects.toBeInstanceOf(ApiError);
    expect(refreshAccessToken).not.toHaveBeenCalled();
  });

  it("handles 204 with no body and posts without a body", async () => {
    const fetchImpl = vi.fn().mockResolvedValue(new Response(null, { status: 204 }));
    await expect(createApiClient("http://api.test", fetchImpl).post("/auth/logout")).resolves.toBeNull();
    expect((fetchImpl.mock.calls[0][1] as RequestInit).body).toBeUndefined();
  });
});
