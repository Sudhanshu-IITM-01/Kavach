import { render } from "@testing-library/react";
import type { ReactElement } from "react";
import { vi } from "vitest";
import { create } from "zustand";

import type { Rules } from "@/components/info/rules";
import { ApiError, type ApiClient } from "@/lib/apiClient";
import { ServicesProvider } from "@/lib/apiContext";
import type { FamilyState, UseFamily } from "@/store/familyStore";
import type { FamilyWithWallet, Member, Page } from "@/types/api";

/** What GET /info/rules returns in the tests (mirrors backend/.env.test). */
export const RULES: Rules = {
  safety_score_per_scam: 5,
  safety_score_max: 100,
  safety_discount_pct_per_point: 0.2,
  safety_discount_max_pct: 20,
  max_cover_weeks_of_income: 4,
  policy_term_days: 7,
  wallet_topup_max: 50000,
  languages: ["hi-IN", "en-IN"],
};

export const FAMILY: FamilyWithWallet = {
  id: 7,
  name: "Das family",
  district: "Puri",
  preferred_language: "hi",
  safety_score: 30,
  created_at: "2026-12-12T00:00:00Z",
  wallet_balance: 1000,
};

export const MEMBER: Member = {
  id: 3,
  family_id: 7,
  name: "Ravi",
  role: "earner",
  phone: null,
  occupation: "fisherman",
  created_at: "2026-12-12T00:00:00Z",
};

export const page = <T,>(items: T[], totalPages = 1): Page<T> => ({
  items,
  page: 1,
  page_size: 10,
  total: items.length,
  total_pages: totalPages,
});

export const apiError = (code: string, status = 400) => new ApiError(code, status, "req-1");

export type Route = (path: string, body?: unknown) => unknown;

/** A fake API client: each call goes to `route`, whose return value (or thrown error) becomes the response. */
export function fakeApi(route: Route) {
  const call = (path: string, body?: unknown) =>
    Promise.resolve().then(() => {
      const result = route(path, body);
      if (result instanceof Error) throw result;
      return result;
    });
  return {
    get: vi.fn((path: string) => call(`GET ${path}`)),
    post: vi.fn((path: string, payload?: unknown) => call(`POST ${path}`, payload)),
    postForm: vi.fn((path: string, form: FormData) => call(`POST ${path}`, form)),
    getBlob: vi.fn((path: string) => call(`BLOB ${path}`)),
  } as unknown as ApiClient & Record<"get" | "post" | "postForm" | "getBlob", ReturnType<typeof vi.fn>>;
}

export function fakeFamily(family: FamilyWithWallet = FAMILY, members: Member[] = [MEMBER]): UseFamily {
  return create<FamilyState>()(() => ({
    familyId: family.id,
    family,
    members,
    load: vi.fn(async () => undefined),
    refresh: vi.fn(async () => undefined),
  }));
}

export function renderWith(ui: ReactElement, api: ApiClient, useFamily: UseFamily = fakeFamily()) {
  return render(
    <ServicesProvider value={{ api, pageSize: 10, recordMaxSeconds: 60, useFamily }}>{ui}</ServicesProvider>,
  );
}
