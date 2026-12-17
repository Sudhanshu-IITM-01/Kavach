import { readFileSync } from "node:fs";

import { afterEach, describe, expect, it, vi } from "vitest";

import robots from "@/app/robots";
import sitemap from "@/app/sitemap";
import { NAV } from "@/components/shell/nav";
import { PRIVATE_PATHS, PUBLIC_PATHS, siteOrigin } from "@/lib/site";
import { tokenColour } from "@/lib/tokens";

afterEach(() => vi.unstubAllEnvs());

describe("siteOrigin", () => {
  it("accepts a bare origin", () => {
    expect(siteOrigin("https://raksha.example.com").href).toBe("https://raksha.example.com/");
  });

  it.each([undefined, "", "raksha.example.com", "https://raksha.example.com/", "https://raksha.example.com/app"])(
    "refuses %j instead of publishing wrong links",
    (value) => {
      expect(() => siteOrigin(value)).toThrow(/SITE_URL/);
    },
  );
});

describe("robots.txt and sitemap.xml", () => {
  it("keeps crawlers out of every signed-in page and the API, and points them at the sitemap", () => {
    vi.stubEnv("SITE_URL", "https://raksha.example.com");
    const rules = robots();
    expect(rules.sitemap).toBe("https://raksha.example.com/sitemap.xml");
    const disallow = (Array.isArray(rules.rules) ? rules.rules[0] : rules.rules).disallow;
    for (const item of NAV) expect(disallow).toContain(item.href);
    expect(disallow).toContain("/api/");
  });

  it("lists only the public pages, with absolute URLs", () => {
    vi.stubEnv("SITE_URL", "https://raksha.example.com");
    expect(sitemap().map((entry) => entry.url)).toEqual([
      "https://raksha.example.com/",
      "https://raksha.example.com/login",
      "https://raksha.example.com/signup",
    ]);
    expect(PUBLIC_PATHS.some((path) => PRIVATE_PATHS.includes(path))).toBe(false);
  });
});

describe("tokenColour", () => {
  const css = readFileSync("styles/tokens.css", "utf8");

  it("reads a colour from the palette", () => {
    expect(tokenColour(css, "color-ember-500")).toMatch(/^#[0-9a-f]{6}$/i);
  });

  it("names a missing token instead of drawing the wrong colour", () => {
    expect(() => tokenColour(css, "color-missing")).toThrow("--color-missing");
  });
});
