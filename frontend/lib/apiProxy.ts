/**
 * Same-origin API in production. When NEXT_PUBLIC_API_BASE_URL is a path (e.g. /api/v1), the browser calls this
 * site and Next.js rewrites those requests to the backend at API_PROXY_ORIGIN. The refresh cookie is then
 * first-party, so sign-in survives a reload even in browsers that block third-party cookies (Safari).
 * When the base URL is absolute (local development), the browser calls the backend directly and nothing is rewritten.
 */
export interface Rewrite {
  source: string;
  destination: string;
}

export const isRelativeApi = (apiBaseUrl: string): boolean => apiBaseUrl.startsWith("/");

export function apiRewrites(apiBaseUrl: string, proxyOrigin: string | undefined): Rewrite[] {
  if (!isRelativeApi(apiBaseUrl)) return [];
  if (proxyOrigin === undefined || !/^https?:\/\/[^/]+$/.test(proxyOrigin.trim())) {
    throw new Error("API_PROXY_ORIGIN must be the backend origin (e.g. https://api.example.com) when the API base URL is a path");
  }
  const base = apiBaseUrl.replace(/\/+$/, "");
  return [{ source: `${base}/:path*`, destination: `${proxyOrigin.trim()}${base}/:path*` }];
}
