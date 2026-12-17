import { afterEach, describe, expect, it, vi } from "vitest";

const auth = vi.hoisted(() => ({
  rendered: [] as HTMLElement[],
  cleared: 0,
  send: vi.fn(),
}));

vi.mock("firebase/app", () => ({ getApps: () => [], getApp: vi.fn(), initializeApp: () => ({}) }));
vi.mock("firebase/auth", () => ({
  getAuth: () => ({}),
  signInWithPhoneNumber: auth.send,
  RecaptchaVerifier: class {
    constructor(_auth: unknown, element: HTMLElement) {
      // Like reCAPTCHA itself: an element can host one widget, ever.
      if (auth.rendered.includes(element)) throw new Error("reCAPTCHA has already been rendered in this element");
      auth.rendered.push(element);
    }
    clear() {
      auth.cleared += 1;
    }
  },
}));

import { describeError } from "@/lib/describeError";
import { sendOtp } from "@/lib/firebase";

const CONFIG = { apiKey: "k", authDomain: "d", projectId: "p", appId: "a" };

afterEach(() => {
  document.body.innerHTML = "";
  auth.rendered.length = 0;
  auth.cleared = 0;
  auth.send.mockReset();
});

describe("sendOtp", () => {
  it("can be retried after a failed send without reCAPTCHA refusing to render again", async () => {
    document.body.innerHTML = '<div id="recaptcha"></div>';
    auth.send.mockRejectedValueOnce({ code: "auth/billing-not-enabled" });
    await expect(sendOtp(CONFIG, "+919999999999", "recaptcha")).rejects.toEqual({ code: "auth/billing-not-enabled" });

    auth.send.mockResolvedValueOnce({ confirm: async () => ({ user: { getIdToken: async () => "id-token" } }) });
    const confirm = await sendOtp(CONFIG, "+919999999999", "recaptcha");
    await expect(confirm("123456")).resolves.toBe("id-token");

    expect(auth.cleared).toBe(2);
    expect(document.getElementById("recaptcha")?.children).toHaveLength(0);
  });

  it("names a missing container instead of failing inside reCAPTCHA", async () => {
    await expect(sendOtp(CONFIG, "+919999999999", "nowhere")).rejects.toThrow("#nowhere");
  });
});

describe("describeError", () => {
  it("explains that text codes are off when Firebase billing is not enabled", () => {
    expect(describeError({ code: "auth/billing-not-enabled" })).toMatch(/demo number/);
  });
});
