import { act, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { create } from "zustand";

import { progressOf, stepOf } from "@/components/landing/motion";
import { isActive, NAV, titleFor } from "@/components/shell/nav";
import { LandingScreen } from "@/screens/LandingScreen";
import type { AuthState, AuthStatus } from "@/store/authStore";

function fakeAuth(status: AuthStatus) {
  const bootstrap = vi.fn(async () => {});
  const useAuth = create<AuthState>()(() => ({
    status,
    user: null,
    family: null,
    accessToken: null,
    bootstrap,
    register: vi.fn(),
    login: vi.fn(),
    refresh: vi.fn(async () => null),
    logout: vi.fn(),
  }));
  return { useAuth, bootstrap };
}

describe("scroll progress", () => {
  it("runs from 0 to 1 while a pinned section scrolls past, and maps to steps", () => {
    expect(progressOf(200, 3000, 1000)).toBe(0);
    expect(progressOf(-1000, 3000, 1000)).toBe(0.5);
    expect(progressOf(-2600, 3000, 1000)).toBe(1);
    expect(progressOf(0, 800, 1000)).toBe(1);
    expect(stepOf(0, 3)).toBe(0);
    expect(stepOf(0.5, 3)).toBe(1);
    expect(stepOf(1, 3)).toBe(2);
  });
});

describe("dashboard home moved to /home", () => {
  it("links Home to /home and matches only its own section", () => {
    expect(NAV[0]).toMatchObject({ href: "/home", label: "Home" });
    expect(isActive("/home", "/home")).toBe(true);
    expect(isActive("/shield/4", "/shield")).toBe(true);
    expect(isActive("/shieldx", "/shield")).toBe(false);
    expect(titleFor("/home")).toBe("Home");
  });
});

describe("LandingScreen", () => {
  it("tells the story and offers sign-up and log-in to a visitor", async () => {
    const { useAuth, bootstrap } = fakeAuth("anonymous");
    render(<LandingScreen useAuth={useAuth} />);
    await act(async () => {
      await new Promise((r) => requestAnimationFrame(() => r(null)));
    });
    expect(bootstrap).toHaveBeenCalled();
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Some voices lie.Kavach hears them.");
    for (const name of ["01 · The call", "02 · The storm", /Four kinds of cover/, /Three steps/, /listen than read/, "Kavach keeps watch."]) {
      expect(screen.getByRole("heading", { name })).toBeInTheDocument();
    }
    expect(screen.getAllByRole("link", { name: "Get started" })[0]).toHaveAttribute("href", "/signup");
    expect(screen.getAllByRole("link", { name: "Log in" })[0]).toHaveAttribute("href", "/login");
    expect(screen.queryByRole("link", { name: "Open your dashboard" })).toBeNull();
    expect(screen.getByRole("link", { name: "The storm" })).toHaveAttribute("href", "#storm");
    expect(screen.getByText(/It is not paid out automatically yet/)).toBeInTheDocument();
  });

  it("offers the dashboard instead when a session is open", () => {
    const { useAuth } = fakeAuth("authenticated");
    render(<LandingScreen useAuth={useAuth} />);
    expect(screen.getAllByRole("link", { name: "Open your dashboard" })[0]).toHaveAttribute("href", "/home");
    expect(screen.queryByRole("link", { name: "Get started" })).toBeNull();
  });
});
