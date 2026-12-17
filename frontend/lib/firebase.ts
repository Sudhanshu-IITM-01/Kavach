/** Firebase phone verification (signup only). Uses an invisible reCAPTCHA; returns a confirm step for the OTP. */
import { getApp, getApps, initializeApp, type FirebaseApp } from "firebase/app";
import { getAuth, RecaptchaVerifier, signInWithPhoneNumber } from "firebase/auth";

import type { FirebaseWebConfig } from "@/lib/config";

/** Confirms the OTP and resolves with the Firebase ID token for /auth/register. */
export type ConfirmOtp = (code: string) => Promise<string>;

function firebaseApp(config: FirebaseWebConfig): FirebaseApp {
  return getApps().length > 0 ? getApp() : initializeApp(config);
}

export async function sendOtp(config: FirebaseWebConfig, phoneE164: string, containerId: string): Promise<ConfirmOtp> {
  const auth = getAuth(firebaseApp(config));
  // reCAPTCHA refuses to render twice into one element, even after clear(), so each attempt gets a fresh child:
  // without this, a retry after a failed send fails with "reCAPTCHA has already been rendered in this element".
  const container = document.getElementById(containerId);
  if (!container) throw new Error(`reCAPTCHA container #${containerId} is not on the page`);
  const slot = document.createElement("div");
  container.appendChild(slot);
  const verifier = new RecaptchaVerifier(auth, slot, { size: "invisible" });
  try {
    const confirmation = await signInWithPhoneNumber(auth, phoneE164, verifier);
    return async (code: string) => {
      const credential = await confirmation.confirm(code);
      return credential.user.getIdToken();
    };
  } finally {
    verifier.clear();
    slot.remove();
  }
}
