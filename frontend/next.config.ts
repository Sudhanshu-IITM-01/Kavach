import type { NextConfig } from "next";

import { apiRewrites } from "./lib/apiProxy";
import { requireEnv } from "./lib/config";
import { securityHeaders } from "./lib/securityHeaders";

const apiBaseUrl = requireEnv("NEXT_PUBLIC_API_BASE_URL", process.env.NEXT_PUBLIC_API_BASE_URL);
// Validated now, so a deploy with a path base URL but no backend origin fails at build time, not on first request.
const rewrites = apiRewrites(apiBaseUrl, process.env.API_PROXY_ORIGIN);

const nextConfig: NextConfig = {
  devIndicators: false,
  async rewrites() {
    return rewrites;
  },
  async headers() {
    const headers = securityHeaders(
      apiBaseUrl,
      requireEnv("NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN", process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN),
      process.env.NODE_ENV !== "production",
    );
    return [{ source: "/:path*", headers }];
  },
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
