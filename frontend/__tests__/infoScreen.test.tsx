import { act, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ usePathname: () => "/info", useRouter: () => ({ replace: vi.fn() }) }));

import { activeTopic } from "@/components/info/useActiveTopic";
import { discountFor, heardIn, languageName, listWords, scamsToMax } from "@/components/info/rules";
import { NAV, titleFor } from "@/components/shell/nav";
import { SideRail } from "@/components/shell/SideRail";
import { InfoScreen, TOPICS } from "@/screens/InfoScreen";
import { FAMILY, RULES, apiError, fakeApi, renderWith } from "./helpers/services";


describe("rules helpers", () => {
  it("works out the discount, capped, and the scams left to the maximum", () => {
    expect(discountFor(25, RULES)).toBe(5);
    expect(discountFor(150, RULES)).toBe(20);
    expect(scamsToMax(25, RULES)).toBe(15);
    expect(scamsToMax(100, RULES)).toBe(0);
  });

  it("names languages and lists words", () => {
    expect(languageName("hi-IN")).toBe("Hindi");
    expect(languageName("xx")).toBe("xx");
    expect(listWords(["Hindi", "English"])).toBe("Hindi and English");
    expect(listWords(["Hindi"])).toBe("Hindi");
    expect(listWords(["Hindi", "English"], "or")).toBe("Hindi or English");
    expect(heardIn(RULES)).toBe("Hindi or English");
  });
});

describe("Info navigation", () => {
  it("puts Info after Family and titles the page", () => {
    expect(NAV.map((n) => n.label).slice(-2)).toEqual(["Family", "Info"]);
    expect(titleFor("/info")).toBe("Info");
    render(<SideRail onLogout={vi.fn()} />);
    expect(screen.getByRole("link", { name: "Info" })).toHaveAttribute("aria-current", "page");
  });
});

describe("InfoScreen", () => {
  it("shows every topic with the live rules and the family's own discount", async () => {
    const api = fakeApi((path) => (path === "GET /info/rules" ? RULES : null));
    renderWith(<InfoScreen />, api);
    for (const t of TOPICS) expect(await screen.findByRole("heading", { name: t.label, level: 2 })).toBeInTheDocument();
    expect(screen.getByText(/By 5 points each time Scam Shield gives a scam verdict, up to 100/)).toBeInTheDocument();
    expect(screen.getByText(/takes 0.2% off new quotes, up to 20% off/)).toBeInTheDocument();
    // FAMILY has a safety score of 30: 30 × 0.2% = 6%, and 14 more scams reach 100.
    expect(screen.getByText(/has a score of 30, so new quotes get 6% off\. 14 more scams/)).toBeInTheDocument();
    expect(screen.getByText(/up to ₹50,000 at a time/)).toBeInTheDocument();
    expect(screen.getByText(/Calls are understood in Hindi and English/)).toBeInTheDocument();
    expect(screen.getByText(/start 7-day cover/)).toBeInTheDocument();
    expect(screen.getByText(/more than the most allowed for this weekly income\. \(At most 4 weeks of income\.\)/)).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: "Scam Shield" })[0]).toHaveAttribute("href", "#shield");
    expect(FAMILY.safety_score).toBe(30);
  });

  it("says so when the rules can't be loaded", async () => {
    renderWith(<InfoScreen />, fakeApi(() => apiError("SOMETHING_NEW", 500)));
    expect(await screen.findByText("Something went wrong. Please try again.")).toBeInTheDocument();
  });
});

describe("Info topic highlight while scrolling", () => {
  const ids = ["about", "start", "home"] as const;
  function place(tops: Record<string, number>) {
    document.body.innerHTML = "";
    for (const [id, top] of Object.entries(tops)) {
      const el = document.createElement("section");
      el.id = id;
      el.getBoundingClientRect = () => ({ top }) as DOMRect;
      document.body.append(el);
    }
  }

  it("picks the last section whose top has reached the reading line", () => {
    place({ about: -900, start: 20, home: 600 });
    expect(activeTopic(ids)).toBe("start");
    place({ about: 10, start: 500, home: 900 });
    expect(activeTopic(ids)).toBe("about");
  });

  it("marks the matching topic link as the current location after a scroll", async () => {
    const api = fakeApi((path) => (path === "GET /info/rules" ? RULES : null));
    renderWith(<InfoScreen />, api);
    await screen.findByRole("heading", { name: "Glossary", level: 2 });
    for (const t of TOPICS) {
      const el = document.getElementById(t.id)!;
      el.getBoundingClientRect = () => ({ top: t.id === "about" || t.id === "start" || t.id === "home" || t.id === "shield" ? -100 : 900 }) as DOMRect;
    }
    await act(async () => {
      window.dispatchEvent(new Event("scroll"));
      await new Promise((r) => requestAnimationFrame(() => r(null)));
    });
    expect(screen.getByRole("link", { name: "Scam Shield", current: "location" })).toHaveAttribute("href", "#shield");
    expect(screen.getByRole("link", { name: "Cover" })).not.toHaveAttribute("aria-current");
  });
});
