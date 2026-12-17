import { describe, expect, it, vi } from "vitest";

import { ApiError, createApiClient } from "@/lib/apiClient";
import { messageFor } from "@/lib/errorMessages";

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

describe("apiClient", () => {
  it("returns parsed JSON and never caches", async () => {
    const fetchImpl = vi.fn().mockResolvedValue(json(200, { status: "ok" }));
    const api = createApiClient("http://api.test", fetchImpl);
    await expect(api.get("/health")).resolves.toEqual({ status: "ok" });
    expect(fetchImpl).toHaveBeenCalledWith("http://api.test/health", expect.objectContaining({ cache: "no-store" }));
  });

  it("maps a backend error body to ApiError", async () => {
    const body = { error: { code: "AUTH_ACCOUNT_LOCKED", message: "x", request_id: "rid" } };
    const api = createApiClient("http://api.test", vi.fn().mockResolvedValue(json(423, body)));
    const err = (await api.get("/x").catch((e) => e)) as ApiError;
    expect(err).toBeInstanceOf(ApiError);
    expect([err.code, err.status, err.requestId]).toEqual(["AUTH_ACCOUNT_LOCKED", 423, "rid"]);
    expect(err.message).toBe("Too many wrong PINs. Try again later.");
  });

  it("uses the general code for a non-JSON error", async () => {
    const api = createApiClient("http://api.test", vi.fn().mockResolvedValue(new Response("oops", { status: 502 })));
    const err = (await api.get("/x").catch((e) => e)) as ApiError;
    expect([err.code, err.status]).toEqual(["RAKSHA_INTERNAL_ERROR", 502]);
  });

  it("uses the general code for a network failure", async () => {
    const api = createApiClient("http://api.test", vi.fn().mockRejectedValue(new TypeError("down")));
    const err = (await api.post("/x", {}).catch((e) => e)) as ApiError;
    expect([err.code, err.status]).toEqual(["RAKSHA_INTERNAL_ERROR", 0]);
  });

  it("sends JSON on post", async () => {
    const fetchImpl = vi.fn().mockResolvedValue(json(200, {}));
    await createApiClient("http://api.test", fetchImpl).post("/p", { a: 1 });
    expect(fetchImpl.mock.calls[0][1]).toMatchObject({ method: "POST", body: '{"a":1}' });
  });
});

describe("messageFor", () => {
  it("falls back to the general message for unknown codes", () =>
    expect(messageFor("NOT_A_CODE")).toBe(messageFor("RAKSHA_INTERNAL_ERROR")));
});
