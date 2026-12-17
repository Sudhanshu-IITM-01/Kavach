/** The site's own public origin (SITE_URL, server-only), for canonical links, share cards, robots.txt and the sitemap.
 *  Required: a missing or malformed value fails the build instead of publishing wrong links. */
import { NAV } from "@/components/shell/nav";
import { requireEnv } from "@/lib/config";

const ORIGIN = /^https?:\/\/[^/]+$/;

/** Pages anyone may visit; everything else is behind login. */
export const PUBLIC_PATHS = ["/", "/login", "/signup"] as const;

/** Signed-in pages and the API proxy: nothing there is for search engines. */
export const PRIVATE_PATHS: readonly string[] = [...NAV.map((item) => item.href), "/api/"];

export function siteOrigin(value: string | undefined = process.env.SITE_URL): URL {
  const origin = requireEnv("SITE_URL", value);
  if (!ORIGIN.test(origin)) {
    throw new Error("SITE_URL must be the site's origin, e.g. https://raksha.example.com (no path or trailing slash)");
  }
  return new URL(origin);
}
