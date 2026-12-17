import { describe, expect, it } from "vitest";

import { apiRewrites } from "@/lib/apiProxy";
import { messageFor } from "@/lib/errorMessages";
import { contentSecurityPolicy, securityHeaders } from "@/lib/securityHeaders";

const directive = (csp: string, name: string) => csp.split("; ").find((d) => d.startsWith(`${name} `));

describe("security headers", () => {
  it("lets the page reach only our API and Firebase's Google hosts", () => {
    const csp = contentSecurityPolicy("http://localhost:8010/api/v1", "raksha.firebaseapp.com", false);
    expect(directive(csp, "connect-src")).toContain("http://localhost:8010");
    expect(directive(csp, "connect-src")).toContain("https://identitytoolkit.googleapis.com");
    expect(directive(csp, "frame-src")).toBe("frame-src https://www.google.com https://raksha.firebaseapp.com");
    expect(directive(csp, "media-src")).toBe("media-src 'self' blob:");
    expect(directive(csp, "frame-ancestors")).toBe("frame-ancestors 'none'");
    expect(directive(csp, "object-src")).toBe("object-src 'none'");
    expect(csp).not.toContain("unsafe-eval");
    expect(csp).not.toContain("ws:");
  });

  it("needs no extra host when the API is same-origin (a proxied path)", () => {
    const csp = contentSecurityPolicy("/api/v1", "raksha.firebaseapp.com", false);
    expect(directive(csp, "connect-src")).toMatch(/^connect-src 'self' https:\/\/identitytoolkit/);
  });

  it("proxies a path API to the backend origin, and nothing when the API is absolute", () => {
    expect(apiRewrites("/api/v1", "https://raksha-api.onrender.com")).toEqual([
      { source: "/api/v1/:path*", destination: "https://raksha-api.onrender.com/api/v1/:path*" },
    ]);
    expect(apiRewrites("http://localhost:8010/api/v1", undefined)).toEqual([]);
    expect(() => apiRewrites("/api/v1", undefined)).toThrow(/API_PROXY_ORIGIN/);
    expect(() => apiRewrites("/api/v1", "https://raksha-api.onrender.com/api")).toThrow(/API_PROXY_ORIGIN/);
  });

  it("adds only what hot reload needs in dev", () => {
    const csp = contentSecurityPolicy("http://localhost:8010/api/v1", "raksha.firebaseapp.com", true);
    expect(directive(csp, "script-src")).toContain("'unsafe-eval'");
    expect(directive(csp, "connect-src")).toContain("ws:");
  });

  it("sends the other headers, allowing the microphone only for this site", () => {
    const byKey = Object.fromEntries(securityHeaders("https://api.example.test", "x.firebaseapp.com", false).map((h) => [h.key, h.value]));
    expect(byKey["X-Content-Type-Options"]).toBe("nosniff");
    expect(byKey["X-Frame-Options"]).toBe("DENY");
    expect(byKey["Permissions-Policy"]).toBe("microphone=(self), camera=(), geolocation=()");
  });

  it("has a plain message for rate limiting", () => {
    expect(messageFor("RATE_LIMITED")).toBe("Too many tries in a short time. Please wait a minute and try again.");
  });
});
