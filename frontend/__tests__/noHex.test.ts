import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = path.resolve(__dirname, "..");
const SCAN = ["app", "components", "screens", "lib", "store", "styles"];
const ALLOWED = new Set([path.join(ROOT, "styles", "tokens.css")]);
const HEX = /#[0-9a-fA-F]{3}(?:[0-9a-fA-F]{3})?\b/;

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) return files(full);
    return /\.(tsx?|css)$/.test(name) ? [full] : [];
  });
}

describe("design tokens", () => {
  it("keeps raw hex colours in styles/tokens.css only", () => {
    const offenders = SCAN.flatMap((d) => files(path.join(ROOT, d)))
      .filter((f) => !ALLOWED.has(f) && HEX.test(readFileSync(f, "utf8")))
      .map((f) => path.relative(ROOT, f));
    expect(offenders).toEqual([]);
  });
});
