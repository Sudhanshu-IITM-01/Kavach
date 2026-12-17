import { fireEvent, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";

import { SAMPLE_QUOTE } from "@/app/media-kit/samples";
import { CoverScreen } from "@/screens/CoverScreen";
import { useUiStore } from "@/store/uiStore";
import type { Policy } from "@/types/api";
import { apiError, fakeApi, fakeFamily, page, renderWith, type Route } from "./helpers/services";

const QUOTED: Policy = { ...SAMPLE_QUOTE, id: 11, member_id: 3 };
const ACTIVE: Policy = { ...QUOTED, status: "active" };

function routes(overrides: Record<string, unknown> = {}): Route {
  return (path) => {
    if (path in overrides) return overrides[path];
    if (path.startsWith("GET /policies")) return page([]);
    if (path === "POST /policies/quote") return QUOTED;
    if (path === "POST /policies/11/activate") return ACTIVE;
    throw new Error(`unexpected ${path}`);
  };
}

async function quoteByText() {
  fireEvent.change(screen.getByLabelText("Your request"), { target: { value: "10000 cyclone cover, 4000 a week" } });
  fireEvent.click(screen.getByRole("button", { name: "Get a quote" }));
  return screen.findByTestId("quote");
}

describe("CoverScreen", () => {
  beforeEach(() => useUiStore.setState({ toasts: [] }));

  it("quotes from text, then activates and refreshes the wallet", async () => {
    const api = fakeApi(routes());
    const useFamily = fakeFamily();
    renderWith(<CoverScreen />, api, useFamily);
    await quoteByText();
    const form = api.postForm.mock.calls[0][1] as FormData;
    expect(form.get("member_id")).toBe("3");
    expect(form.get("text")).toBe("10000 cyclone cover, 4000 a week");
    expect(form.get("audio")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: /Pay ₹151/ }));
    await waitFor(() => expect(useFamily.getState().refresh).toHaveBeenCalled());
    expect(screen.queryByRole("button", { name: /Pay ₹151/ })).toBeNull();
    expect(useUiStore.getState().toasts[0].message).toContain("Cover active");
  });

  it("fills the request from a peril chip", () => {
    renderWith(<CoverScreen />, fakeApi(routes()));
    fireEvent.click(screen.getByRole("button", { name: "Heatwave" }));
    expect(screen.getByLabelText("Your request")).toHaveValue("Heatwave cover, ");
    expect(screen.queryByText("Quotes waiting")).toBeNull();
  });

  it("points to the wallet when the balance is too low", async () => {
    renderWith(
      <CoverScreen />,
      fakeApi(routes({ "POST /policies/11/activate": apiError("INSUFFICIENT_WALLET_BALANCE", 409) })),
    );
    await quoteByText();
    fireEvent.click(screen.getByRole("button", { name: /Pay ₹151/ }));
    expect(await screen.findByRole("link", { name: "Top up" })).toHaveAttribute("href", "/wallet");
    expect(useUiStore.getState().toasts[0].message).toBe("Your wallet balance is too low for this premium.");
  });

  it("hides the demo panel when simulation is turned off", async () => {
    renderWith(
      <CoverScreen />,
      fakeApi(routes({ "POST /triggers/simulate": apiError("TRIGGER_SIMULATION_DISABLED", 403) })),
    );
    fireEvent.click(screen.getByRole("button", { name: "Simulate severe aqi" }));
    await waitFor(() => expect(screen.queryByTestId("demo-panel")).toBeNull());
  });

  it("reports a simulated payout and refreshes the family", async () => {
    const result = {
      district: "Puri", peril: "severe_aqi", source: "simulated", value: 448, threshold: 400, unit: "AQI", met: true,
      event_id: 1, payouts: [{ id: 1, policy_id: 11, trigger_event_id: 1, amount: 10000, audio_file: null, created_at: "" }],
    };
    const useFamily = fakeFamily();
    const api = fakeApi(routes({ "POST /triggers/simulate": result }));
    renderWith(<CoverScreen />, api, useFamily);
    fireEvent.click(screen.getByRole("button", { name: "Simulate severe aqi" }));
    expect(await screen.findByRole("status")).toHaveTextContent("Paid ₹10,000 to 1 policy.");
    expect(api.post).toHaveBeenCalledWith("/triggers/simulate", { district: "Puri", peril: "severe_aqi" });
    await waitFor(() => expect(useFamily.getState().refresh).toHaveBeenCalled());
  });
});

describe("CoverScreen after a payout", () => {
  beforeEach(() => useUiStore.setState({ toasts: [] }));

  it("refreshes the open quote card so it shows paid", async () => {
    const result = {
      district: "Puri", peril: "severe_aqi", source: "simulated", value: 448, threshold: 400, unit: "AQI", met: true,
      event_id: 1, payouts: [{ id: 1, policy_id: 11, trigger_event_id: 1, amount: 10000, audio_file: null, created_at: "" }],
    };
    renderWith(
      <CoverScreen />,
      fakeApi(routes({ "POST /triggers/simulate": result, "GET /policies/11": { ...QUOTED, status: "paid" } })),
    );
    await quoteByText();
    fireEvent.click(screen.getByRole("button", { name: "Simulate severe aqi" }));
    await waitFor(() => expect(screen.getByTestId("quote")).toHaveTextContent("paid"));
  });
});
