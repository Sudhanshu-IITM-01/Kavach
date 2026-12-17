import { render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ usePathname: () => "/wallet", useRouter: () => ({ replace: vi.fn() }) }));

import { MIN_BAR, riskBars } from "@/components/dash/riskBars";
import { FamilyRail, initials } from "@/components/shell/FamilyRail";
import { isActive, titleFor } from "@/components/shell/nav";
import { SideRail } from "@/components/shell/SideRail";
import { greetingFor, TopBar } from "@/components/shell/TopBar";
import { HomeScreen } from "@/screens/HomeScreen";
import type { CallSummary, Payout } from "@/types/api";
import { FAMILY, MEMBER, RULES, apiError, fakeApi, page, renderWith } from "./helpers/services";

const call = (id: number, verdict: CallSummary["verdict"], p: number, at: string): CallSummary => ({
  id, member_id: 3, verdict, scam_type: null, scam_probability: p, created_at: at,
});

describe("shell helpers", () => {
  it("greets by the hour", () => {
    expect(greetingFor(3)).toBe("Good night");
    expect(greetingFor(9)).toBe("Good morning");
    expect(greetingFor(14)).toBe("Good afternoon");
    expect(greetingFor(20)).toBe("Good evening");
  });

  it("matches the current section and its title", () => {
    expect(isActive("/home", "/home")).toBe(true);
    expect(isActive("/shield/4", "/home")).toBe(false);
    expect(isActive("/shield/4", "/shield")).toBe(true);
    expect(titleFor("/shield/4")).toBe("Scam Shield");
    expect(titleFor("/nowhere")).toBe("Kavach");
  });

  it("makes initials from up to two names", () => {
    expect(initials("ravi")).toBe("R");
    expect(initials(" Sita  Devi Das ")).toBe("SD");
  });
});

describe("riskBars", () => {
  it("orders oldest first and floors tiny risks to a visible stub", () => {
    const bars = riskBars(
      [call(2, "scam", 0.97, "2026-12-12T10:00:00Z"), call(1, "safe", 0.01, "2026-12-11T10:00:00Z")],
      () => "x",
    );
    expect(bars.map((b) => b.id)).toEqual([1, 2]);
    expect(bars[0].height).toBe(MIN_BAR);
    expect(bars[1].height).toBe(97);
  });
});

describe("shell", () => {
  it("marks the current section in the rail and logs out", () => {
    const onLogout = vi.fn();
    render(<SideRail onLogout={onLogout} />);
    expect(screen.getByRole("link", { name: "Wallet" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "Home" })).not.toHaveAttribute("aria-current");
    expect(screen.getByRole("navigation", { name: "Sections" })).toHaveClass("dash-rail");
    expect(screen.getByText("Scam Shield")).toHaveClass("dash-rail-label");
    screen.getByRole("button", { name: "Log out" }).click();
    expect(onLogout).toHaveBeenCalled();
  });

  it("shows the family's safety and wallet in the top bar", () => {
    render(<TopBar family={FAMILY} onLogout={vi.fn()} />);
    expect(screen.getByTestId("safety-score")).toHaveTextContent("Safety 30");
    expect(screen.getByTestId("wallet-balance")).toHaveTextContent("₹1,000");
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Wallet");
  });

  it("lists each member in the family rail", () => {
    render(<FamilyRail members={[MEMBER]} />);
    expect(screen.getByText("R")).toBeInTheDocument();
    expect(screen.getByText(/Ravi · earner, fisherman/)).toBeInTheDocument();
  });
});

describe("HomeScreen", () => {
  it("fills the bento from the family and the three lists", async () => {
    const payout: Payout = { id: 1, policy_id: 1, trigger_event_id: 1, amount: 10000, audio_file: null, created_at: "2026-12-12T10:00:00Z" };
    const api = fakeApi((path) => {
      if (path === "GET /info/rules") return RULES;
      if (path.includes("verdict=scam")) return { ...page([]), total: 6 };
      if (path.includes("status=paid")) return { ...page([]), total: 1 };
      if (path.includes("status=quoted")) return { ...page([]), total: 2 };
      if (path.startsWith("GET /calls")) return { ...page([call(1, "scam", 0.99, "2026-12-12T10:00:00Z"), call(2, "safe", 0.02, "2026-12-11T10:00:00Z")]), total: 9 };
      if (path.startsWith("GET /payouts")) return page([payout]);
      return page([]);
    });
    renderWith(<HomeScreen />, api);
    await waitFor(() => expect(screen.getByText("6 scams caught in 9 checks")).toBeInTheDocument());
    expect(screen.getByText("1 paid out · 2 quotes waiting")).toBeInTheDocument();
    expect(screen.getAllByRole("listitem", { name: /risk/ })).toHaveLength(2);
    expect(screen.getByText("+₹10,000")).toBeInTheDocument();
    expect(screen.getByText("fisherman")).toBeInTheDocument();
    expect(screen.getByText("No active cover.")).toBeInTheDocument();
    expect(screen.getByText("Record or upload it. Kavach listens for scam signs in Hindi or English and warns the family.")).toBeInTheDocument();
  });

  it("still offers the call check, without naming languages, when the rules can't be loaded", async () => {
    const api = fakeApi((path) => (path === "GET /info/rules" ? apiError("SOMETHING_NEW", 500) : page([])));
    renderWith(<HomeScreen />, api);
    await waitFor(() => expect(api.get).toHaveBeenCalledWith("/info/rules"));
    expect(screen.getByText("Record or upload it. Kavach listens for scam signs and warns the family.")).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: "Check a call" }).length).toBeGreaterThan(0);
  });
});

describe("Scam Shield", () => {
  it("measures loudness and keeps the newest meter readings", async () => {
    const { levelOf, pushLevel } = await import("@/components/shield/level");
    expect(levelOf(new Float32Array())).toBe(0);
    expect(levelOf(new Float32Array([0.5, -0.5]))).toBe(1);
    expect(levelOf(new Float32Array([0.1, -0.1]))).toBeCloseTo(0.4);
    expect(pushLevel([1, 2, 3], 4, 3)).toEqual([2, 3, 4]);
  });

  it("shows no totals of its own, just the studio and past checks with their risk", async () => {
    const { ShieldScreen } = await import("@/screens/ShieldScreen");
    const api = fakeApi((path) => {
      if (path === "GET /info/rules") return RULES;
      if (path.includes("verdict=scam")) return { ...page([]), total: 4 };
      if (path.includes("verdict=")) return { ...page([]), total: 1 };
      return page([call(9, "scam", 0.93, "2026-12-12T10:00:00Z")]);
    });
    renderWith(<ShieldScreen />, api);
    await waitFor(() => expect(screen.getByText("93%")).toBeInTheDocument());
    expect(screen.getByRole("radio", { name: /Ravi/ })).toHaveAttribute("aria-checked", "true");
    expect(screen.getByRole("button", { name: "Record" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Check this call" })).toBeDisabled();
    expect(screen.queryByText("Scams caught")).toBeNull();
    expect(await screen.findByText(/Kavach listens for scam signs in Hindi or English\./)).toBeInTheDocument();
  });
});

describe("Cover", () => {
  it("starts a request with the chosen peril and keeps what was typed after it", async () => {
    const { perilIcon, withPeril } = await import("@/components/cover/perils");
    expect(withPeril("", "Cyclone")).toBe("Cyclone cover, ");
    expect(withPeril("Heatwave cover, 10000, I earn 4000", "Cyclone")).toBe("Cyclone cover, 10000, I earn 4000");
    expect(perilIcon("heavy_rain")).toBe("rain");
    expect(perilIcon("flood")).toBe("shield");
  });
});
