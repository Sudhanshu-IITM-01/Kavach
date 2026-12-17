/** User-facing message per backend error code. Unknown codes get the general RAKSHA_INTERNAL_ERROR message. */
export const GENERAL_ERROR_CODE = "RAKSHA_INTERNAL_ERROR";

const NOT_FOUND = "We couldn't find what you asked for.";
const RELOGIN = "Please log in again.";
const SERVICE_DOWN = "A service we depend on is having trouble. Please try again in a moment.";

export const ERROR_MESSAGES: Record<string, string> = {
  VALIDATION_ERROR: "Some details are missing or invalid.",
  AUDIO_MISSING: "Please upload or record the call audio.",
  AUDIO_UNSUPPORTED_FORMAT: "This audio format isn't supported. Try WAV, MP3 or M4A.",
  AUDIO_TOO_LARGE: "The recording is too large. Please send a shorter one.",
  AUDIO_TOO_LONG: "The recording is too long. Please send a shorter one.",
  AUDIO_NO_SPEECH: "We couldn't hear any speech in the recording.",
  QUOTE_DETAILS_MISSING: "Please say what to insure against, the cover amount and your weekly income.",
  QUOTE_INPUT_MISSING: "Send either a voice recording or text, not both.",
  WALLET_TOPUP_TOO_LARGE: "This top-up is larger than allowed.",
  TRIGGER_SIMULATION_DISABLED: "Weather simulation is turned off.",
  TRIGGER_UNKNOWN_AREA: "This district or risk is not covered.",
  FAMILY_NOT_FOUND: NOT_FOUND,
  MEMBER_NOT_FOUND: NOT_FOUND,
  CALL_NOT_FOUND: NOT_FOUND,
  POLICY_NOT_FOUND: NOT_FOUND,
  AUDIO_NOT_FOUND: NOT_FOUND,
  ROUTE_NOT_FOUND: NOT_FOUND,
  METHOD_NOT_ALLOWED: "That action isn't allowed here.",
  AUTH_PHONE_NOT_VERIFIED: "Phone verification failed or expired. Please verify again.",
  AUTH_INVALID_CREDENTIALS: "Incorrect phone number or PIN.",
  AUTH_TOKEN_MISSING: RELOGIN,
  AUTH_TOKEN_INVALID: RELOGIN,
  AUTH_TOKEN_EXPIRED: RELOGIN,
  AUTH_FORBIDDEN: "You don't have access to this.",
  AUTH_PHONE_TAKEN: "This phone number is already registered. Please log in.",
  AUTH_ACCOUNT_LOCKED: "Too many wrong PINs. Try again later.",
  AUTH_PROVIDER_ERROR: "Phone verification is unavailable right now.",
  POLICY_INVALID_STATE: "This policy can't be changed in its current state.",
  INSUFFICIENT_WALLET_BALANCE: "Your wallet balance is too low for this premium.",
  STT_PROVIDER_ERROR: "We couldn't understand the audio. Please try again.",
  TTS_PROVIDER_ERROR: "We couldn't generate the voice message.",
  LLM_PROVIDER_ERROR: SERVICE_DOWN,
  RISK_MODEL_ERROR: SERVICE_DOWN,
  WEATHER_PROVIDER_ERROR: "Weather data is unavailable right now.",
  PROVIDER_TIMEOUT: "That took too long. Please try again.",
  DATABASE_UNAVAILABLE: SERVICE_DOWN,
  RATE_LIMITED: "Too many tries in a short time. Please wait a minute and try again.",
  [GENERAL_ERROR_CODE]: "Something went wrong. Please try again.",
};

export function messageFor(code: string): string {
  return ERROR_MESSAGES[code] ?? ERROR_MESSAGES[GENERAL_ERROR_CODE];
}
