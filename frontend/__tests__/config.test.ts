import { describe, expect, it } from "vitest";

import { requireEnv, requireInt } from "@/lib/config";

describe("requireEnv", () => {
  it("returns a set value", () => expect(requireEnv("X", "v")).toBe("v"));
  it("throws when missing", () => expect(() => requireEnv("X", undefined)).toThrow("Missing required"));
  it("throws when blank", () => expect(() => requireEnv("X", "  ")).toThrow("X"));
});

describe("requireInt", () => {
  it("parses a positive integer", () => expect(requireInt("N", "6")).toBe(6));
  it.each(["0", "-1", "4.5", "abc"])("rejects %s", (v) => expect(() => requireInt("N", v)).toThrow("N"));
});
