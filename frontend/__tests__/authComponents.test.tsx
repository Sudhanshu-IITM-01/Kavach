import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { create } from "zustand";

import { AuthGuard } from "@/components/AuthGuard";
import { OtpInput } from "@/components/OtpInput";
import { PinInput } from "@/components/PinInput";
import { SignedIn } from "@/components/SignedIn";
import type { AuthState, AuthStatus } from "@/store/authStore";

const replace = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace }) }));

afterEach(() => {
  cleanup();
  replace.mockReset();
});

describe("PinInput and OtpInput", () => {
  it("PinInput keeps only digits up to the max length and is masked", () => {
    const onChange = vi.fn();
    render(<PinInput label="PIN" value="" onChange={onChange} maxLength={6} />);
    const field = screen.getByLabelText("PIN");
    fireEvent.change(field, { target: { value: "12a34567" } });
    expect(onChange).toHaveBeenCalledWith("123456");
    expect(field.getAttribute("type")).toBe("password");
  });

  it("OtpInput accepts a pasted code with spaces", () => {
    const onChange = vi.fn();
    render(<OtpInput value="" onChange={onChange} length={6} />);
    fireEvent.change(screen.getByLabelText("One-time code"), { target: { value: "123 456" } });
    expect(onChange).toHaveBeenCalledWith("123456");
  });
});

function fakeAuth(status: AuthStatus) {
  const bootstrap = vi.fn().mockResolvedValue(undefined);
  const store = create<AuthState>()(() => ({ status, bootstrap } as unknown as AuthState));
  return { store, bootstrap };
}

describe("AuthGuard", () => {
  it("bootstraps and redirects an anonymous user to login", async () => {
    const { store, bootstrap } = fakeAuth("anonymous");
    await act(async () => {
      render(<AuthGuard useAuth={store} loginPath="/login"><p>secret</p></AuthGuard>);
    });
    expect(bootstrap).toHaveBeenCalled();
    expect(replace).toHaveBeenCalledWith("/login");
  });

  it("always renders its children so Next.js can validate the segment", async () => {
    const { store } = fakeAuth("unknown");
    await act(async () => {
      render(<AuthGuard useAuth={store} loginPath="/login"><p>child</p></AuthGuard>);
    });
    expect(screen.getByText("child")).toBeTruthy();
  });

});

describe("SignedIn", () => {
  it("shows children when authenticated", () => {
    render(<SignedIn useAuth={fakeAuth("authenticated").store}><p>secret</p></SignedIn>);
    expect(screen.getByText("secret")).toBeTruthy();
  });

  it.each(["unknown", "anonymous"] as const)("hides children when %s", (status) => {
    render(<SignedIn useAuth={fakeAuth(status).store}><p>secret</p></SignedIn>);
    expect(screen.queryByText("secret")).toBeNull();
    expect(screen.getByText(/Checking your session/)).toBeTruthy();
  });
});
