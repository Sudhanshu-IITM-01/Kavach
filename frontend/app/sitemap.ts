import type { MetadataRoute } from "next";

import { PUBLIC_PATHS, siteOrigin } from "@/lib/site";

export default function sitemap(): MetadataRoute.Sitemap {
  const origin = siteOrigin();
  return PUBLIC_PATHS.map((path) => ({ url: new URL(path, origin).href, changeFrequency: "monthly", priority: path === "/" ? 1 : 0.5 }));
}
