/**
 * HTTP security headers for every page, built from the public config so the CSP names exactly the hosts the app talks
 * to: our API, and the Google hosts Firebase phone sign-in needs (reCAPTCHA and Identity Toolkit).
 * Next's App Router bootstraps with inline scripts and styles, so 'unsafe-inline' stays for those two; nothing
 * else (no eval, no other script hosts, no framing). Dev mode adds what Next's hot reload needs.
 */
import { isRelativeApi } from "./apiProxy";

export interface Header {
  key: string;
  value: string;
}

const GOOGLE_SCRIPTS = ["https://www.google.com", "https://www.gstatic.com", "https://apis.google.com"];
const GOOGLE_APIS = ["https://identitytoolkit.googleapis.com", "https://securetoken.googleapis.com"];

export function contentSecurityPolicy(apiBaseUrl: string, authDomain: string, dev: boolean): string {
  // A same-origin API (a path, proxied by Next.js) is already covered by 'self'.
  const api = isRelativeApi(apiBaseUrl) ? [] : [new URL(apiBaseUrl).origin];
  const directives: Record<string, string[]> = {
    "default-src": ["'self'"],
    "script-src": ["'self'", "'unsafe-inline'", ...GOOGLE_SCRIPTS, ...(dev ? ["'unsafe-eval'"] : [])],
    "style-src": ["'self'", "'unsafe-inline'"],
    "img-src": ["'self'", "data:", "https://www.gstatic.com"],
    "font-src": ["'self'"],
    "media-src": ["'self'", "blob:"],
    "connect-src": ["'self'", ...api, ...GOOGLE_APIS, "https://www.google.com", ...(dev ? ["ws:"] : [])],
    "frame-src": ["https://www.google.com", `https://${authDomain}`],
    "worker-src": ["'self'", "blob:"],
    "object-src": ["'none'"],
    "base-uri": ["'self'"],
    "form-action": ["'self'"],
    "frame-ancestors": ["'none'"],
  };
  return Object.entries(directives)
    .map(([name, values]) => `${name} ${values.join(" ")}`)
    .join("; ");
}

export function securityHeaders(apiBaseUrl: string, authDomain: string, dev: boolean): Header[] {
  return [
    { key: "Content-Security-Policy", value: contentSecurityPolicy(apiBaseUrl, authDomain, dev) },
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "X-Frame-Options", value: "DENY" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    { key: "Permissions-Policy", value: "microphone=(self), camera=(), geolocation=()" },
  ];
}
