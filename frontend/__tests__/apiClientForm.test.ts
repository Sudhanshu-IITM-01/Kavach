import { describe, expect, it, vi } from "vitest";

import { ApiError, createApiClient } from "@/lib/apiClient";

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
const errorBody = (code: string) => ({ error: { code, message: "x", request_id: "r" } });

describe("apiClient multipart and binary", () => {
  it("posts FormData without forcing a content type, with the token", async () => {
    const fetchImpl = vi.fn().mockResolvedValue(json(201, { id: 1 }));
    const api = createApiClient("http://api.test", fetchImpl, { getAccessToken: () => "tok", refreshAccessToken: vi.fn() });
    const form = new FormData();
    form.append("member_id", "3");
    await expect(api.postForm("/calls/analyze", form)).resolves.toEqual({ id: 1 });
    const init = fetchImpl.mock.calls[0][1] as RequestInit;
    expect(init.body).toBe(form);
    expect(init.method).toBe("POST");
    expect((init.headers as Record<string, string>)["Content-Type"]).toBeUndefined();
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer tok");
  });

  it("maps a multipart error to its code", async () => {
    const api = createApiClient("http://api.test", vi.fn().mockResolvedValue(json(422, errorBody("AUDIO_NO_SPEECH"))));
    const err = (await api.postForm("/x", new FormData()).catch((e) => e)) as ApiError;
    expect(err.code).toBe("AUDIO_NO_SPEECH");
    expect(err.message).toBe("We couldn't hear any speech in the recording.");
  });

  it("refreshes an expired token for a form post", async () => {
    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce(json(401, errorBody("AUTH_TOKEN_EXPIRED")))
      .mockResolvedValueOnce(json(201, { ok: true }));
    const refreshAccessToken = vi.fn().mockResolvedValue("fresh");
    const api = createApiClient("http://api.test", fetchImpl, { getAccessToken: () => "old", refreshAccessToken });
    await expect(api.postForm("/x", new FormData())).resolves.toEqual({ ok: true });
    expect(refreshAccessToken).toHaveBeenCalledTimes(1);
  });

  it("reads audio as a blob, and errors still as codes", async () => {
    const audio = new Response("RIFF", { status: 200, headers: { "Content-Type": "audio/wav" } });
    const fetchImpl = vi.fn().mockResolvedValueOnce(audio).mockResolvedValueOnce(json(404, errorBody("AUDIO_NOT_FOUND")));
    const api = createApiClient("http://api.test", fetchImpl);
    const blob = await api.getBlob("/audio/a.wav");
    expect(await blob.text()).toBe("RIFF");
    const err = (await api.getBlob("/audio/b.wav").catch((e) => e)) as ApiError;
    expect(err.code).toBe("AUDIO_NOT_FOUND");
  });
});
