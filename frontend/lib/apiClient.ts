/**
 * Typed fetch wrapper. Never caches (cache: "no-store") and always sends cookies (credentials: "include").
 * JSON by default; postForm sends multipart (the browser sets the boundary) and getBlob reads binary (audio).
 * Every failure becomes an ApiError with a code. With auth options it sends the Bearer token and, when the
 * backend says AUTH_TOKEN_EXPIRED, refreshes once and retries.
 */
import type { ApiErrorBody } from "@/types/api";
import { GENERAL_ERROR_CODE, messageFor } from "@/lib/errorMessages";

export class ApiError extends Error {
  constructor(
    public readonly code: string,
    public readonly status: number,
    public readonly requestId: string | null,
  ) {
    super(messageFor(code));
    this.name = "ApiError";
  }
}

export interface ApiClientAuth {
  getAccessToken: () => string | null;
  /** Returns a fresh access token, or null when the session is gone. */
  refreshAccessToken: () => Promise<string | null>;
}

export type Headers = Record<string, string>;

function isErrorBody(value: unknown): value is ApiErrorBody {
  const err = (value as ApiErrorBody | null)?.error;
  return typeof err === "object" && err !== null && typeof err.code === "string";
}

export const bearer = (token: string): Headers => ({ Authorization: `Bearer ${token}` });

export function createApiClient(baseUrl: string, fetchImpl: typeof fetch = fetch, auth?: ApiClientAuth) {
  type Read = "json" | "blob";

  async function send<T>(path: string, init: RequestInit, headers: Headers, read: Read): Promise<T> {
    let response: Response;
    try {
      response = await fetchImpl(`${baseUrl}${path}`, {
        ...init,
        headers: { ...(init.headers as Headers | undefined), ...headers },
        cache: "no-store",
        credentials: "include",
      });
    } catch {
      throw new ApiError(GENERAL_ERROR_CODE, 0, null);
    }
    if (response.ok && read === "blob") return (await response.blob()) as T;
    const body: unknown = response.status === 204 ? null : await response.json().catch(() => null);
    if (!response.ok) {
      if (isErrorBody(body)) throw new ApiError(body.error.code, response.status, body.error.request_id);
      throw new ApiError(GENERAL_ERROR_CODE, response.status, response.headers.get("X-Request-ID"));
    }
    return body as T;
  }

  async function request<T>(path: string, init: RequestInit = {}, headers: Headers = {}, read: Read = "json") {
    const token = auth?.getAccessToken();
    try {
      return await send<T>(path, init, token ? { ...bearer(token), ...headers } : headers, read);
    } catch (err) {
      if (!auth || !(err instanceof ApiError) || err.code !== "AUTH_TOKEN_EXPIRED") throw err;
      const fresh = await auth.refreshAccessToken();
      if (!fresh) throw err;
      return send<T>(path, init, { ...bearer(fresh), ...headers }, read);
    }
  }

  return {
    get: <T>(path: string, headers?: Headers) => request<T>(path, {}, headers),
    post: <T>(path: string, payload?: unknown, headers?: Headers) =>
      request<T>(
        path,
        payload === undefined
          ? { method: "POST" }
          : { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) },
        headers,
      ),
    postForm: <T>(path: string, form: FormData) => request<T>(path, { method: "POST", body: form }),
    getBlob: (path: string) => request<Blob>(path, {}, {}, "blob"),
  };
}

export type ApiClient = ReturnType<typeof createApiClient>;
