import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";

import { ErrorToast } from "@/components/ErrorToast";
import { WalletScreen } from "@/screens/WalletScreen";
import { useUiStore } from "@/store/uiStore";
import { apiError, fakeApi, fakeFamily, page, renderWith } from "./helpers/services";

describe("WalletScreen", () => {
  beforeEach(() => useUiStore.setState({ toasts: [] }));

  it("tops up and refreshes the balance", async () => {
    const useFamily = fakeFamily();
    const api = fakeApi((path) => (path === "POST /wallet/topup" ? { family_id: 7, balance: 1500 } : page([])));
    renderWith(<WalletScreen />, api, useFamily);
    fireEvent.change(screen.getByLabelText("Top up (₹)"), { target: { value: "500" } });
    fireEvent.click(screen.getByRole("button", { name: "Add money" }));
    await waitFor(() => expect(useFamily.getState().refresh).toHaveBeenCalled());
    expect(api.post).toHaveBeenCalledWith("/wallet/topup", { amount: 500 });
    expect(useUiStore.getState().toasts[0].message).toBe("Added ₹500. Balance ₹1,500.");
  });

  it("shows the backend message when the top-up is over the cap", async () => {
    const api = fakeApi((path) => (path === "POST /wallet/topup" ? apiError("WALLET_TOPUP_TOO_LARGE", 422) : page([])));
    render(<ErrorToast />);
    renderWith(<WalletScreen />, api);
    fireEvent.change(screen.getByLabelText("Top up (₹)"), { target: { value: "999999" } });
    fireEvent.click(screen.getByRole("button", { name: "Add money" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("This top-up is larger than allowed.");
  });

  it("lists transactions with sign and payouts", async () => {
    const api = fakeApi((path) =>
      path.startsWith("GET /wallet/7/transactions")
        ? page([{ id: 1, type: "premium", amount: -167, reference_id: 11, created_at: "2026-12-12T10:00:00Z" }])
        : page([{ id: 4, policy_id: 11, trigger_event_id: 2, amount: 10000, audio_file: null, created_at: "2026-12-12T10:00:00Z" }]),
    );
    renderWith(<WalletScreen />, api);
    expect(await screen.findByText("−₹167")).toBeInTheDocument();
    expect(await screen.findByText("+₹10,000")).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Balance" })).toHaveTextContent("₹1,000");
  });
});

describe("ErrorToast", () => {
  beforeEach(() => useUiStore.setState({ toasts: [] }));

  it("shows the general message for an unknown code, and closes on click", () => {
    render(<ErrorToast />);
    act(() => useUiStore.getState().notifyError(apiError("SOMETHING_NEW")));
    const toast = screen.getByRole("alert");
    expect(toast).toHaveTextContent("Something went wrong. Please try again.");
    fireEvent.click(toast);
    expect(screen.queryByRole("alert")).toBeNull();
  });
});
