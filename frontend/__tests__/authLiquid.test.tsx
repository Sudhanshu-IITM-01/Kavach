import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import AuthLayout from "@/app/(auth)/layout";
import { STRIP_COUNT, stripDelays } from "@/components/auth/liquid";

describe("liquid welcome panel", () => {
  it("bows the moving edge: middle strips leave first, the ends trail", () => {
    const delays = stripDelays(9, 260);
    const middle = delays[4];
    expect(Math.min(...delays)).toBe(middle);
    expect(delays[0]).toBeGreaterThan(middle);
    expect(delays[8]).toBeGreaterThan(delays[0]); // the tilt: bottom trails a little more than top
    expect(Math.max(...delays)).toBeLessThanOrEqual(260);
    expect(stripDelays(1)).toEqual([0]);
  });

  it("renders the strips and both welcome copies, hidden from screen readers", () => {
    const { container, getByRole } = render(<AuthLayout><form data-auth="login" /></AuthLayout>);
    const strips = container.querySelectorAll("[data-strip]");
    expect(strips).toHaveLength(STRIP_COUNT);
    expect((strips[0] as HTMLElement).style.transitionDelay).toMatch(/ms$/);
    expect(container.querySelector('[data-brand="login"]')?.textContent).toContain("Welcome back");
    expect(container.querySelector('[data-brand="signup"]')?.textContent).toContain("Hello, family");
    expect(container.querySelector('[data-brand="login"]')?.closest("[aria-hidden]")).not.toBeNull();
    expect(getByRole("heading", { name: "Kavach" })).toBeInTheDocument();
  });
});

describe("moving dusk sky", () => {
  it("spreads embers deterministically, already mid-flight", async () => {
    const { EMBER_COUNT, emberLayout } = await import("@/components/auth/AuthBackdrop");
    const embers = emberLayout();
    expect(embers).toHaveLength(EMBER_COUNT);
    expect(emberLayout()).toEqual(embers);
    for (const [left, size, duration, delay] of embers) {
      expect(left).toBeGreaterThanOrEqual(0);
      expect(left).toBeLessThan(100);
      expect(size).toBeGreaterThanOrEqual(2);
      expect(delay).toBeLessThanOrEqual(0);
      expect(-delay).toBeLessThan(duration);
    }
  });

  it("renders behind the card and stays hidden from screen readers", () => {
    const { container } = render(<AuthLayout><form data-auth="login" /></AuthLayout>);
    const sky = container.querySelector(".auth-sky");
    expect(sky?.getAttribute("aria-hidden")).not.toBeNull();
    expect(sky?.querySelectorAll("[data-ember]").length).toBeGreaterThan(0);
  });
});

describe("waves", () => {
  it("builds seamless tiles: every wave starts and ends on its baseline", async () => {
    const { RIBBONS, SEA, WAVE_WIDTH, wavePath } = await import("@/components/auth/waves");
    const line = wavePath(3, 10, 60, false);
    expect(line.startsWith("M0 60 ")).toBe(true);
    expect(line.endsWith(`T${WAVE_WIDTH} 60`)).toBe(true);
    expect(wavePath(2, 10, 50, true)).toMatch(/Z$/);
    expect(SEA).toHaveLength(3);
    expect(RIBBONS.every((r) => !r.path.endsWith("Z"))).toBe(true);
  });

  it("renders each sea layer and ribbon as two side-by-side tiles", () => {
    const { container } = render(<AuthLayout><form data-auth="login" /></AuthLayout>);
    const layers = container.querySelectorAll("[data-wave]");
    expect(layers).toHaveLength(6);
    layers.forEach((layer) => expect(layer.querySelectorAll("svg")).toHaveLength(2));
  });
});
