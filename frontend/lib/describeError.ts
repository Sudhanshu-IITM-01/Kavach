/** One user-facing message for any error: backend ApiError codes, Firebase phone-auth codes, or the general one. */
import { ApiError } from "@/lib/apiClient";
import { GENERAL_ERROR_CODE, messageFor } from "@/lib/errorMessages";

const FIREBASE_MESSAGES: Record<string, string> = {
  "auth/invalid-phone-number": "That mobile number doesn't look right.",
  "auth/too-many-requests": "Too many attempts. Please wait a few minutes and try again.",
  "auth/quota-exceeded": "We can't send more codes today. Please try again tomorrow.",
  "auth/invalid-verification-code": "That code is wrong. Please check the SMS and try again.",
  "auth/code-expired": "That code has expired. Please request a new one.",
  "auth/captcha-check-failed": "We couldn't confirm you're human. Please try again.",
  "auth/operation-not-allowed": "SMS verification isn't available for this number's country yet.",
  "auth/billing-not-enabled": "We can't send text codes yet. Use the demo number shared with you, or try again later.",
};

export function describeError(err: unknown): string {
  if (err instanceof ApiError) return err.message;
  const code = (err as { code?: unknown } | null)?.code;
  if (typeof code === "string" && code in FIREBASE_MESSAGES) return FIREBASE_MESSAGES[code];
  return messageFor(GENERAL_ERROR_CODE);
}
