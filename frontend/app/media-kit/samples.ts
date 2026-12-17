/** Sample data for the media-kit page only. */
import type { Policy, RedFlag } from "@/types/api";

export const SWATCHES = [
  { token: "ink-950", use: "App background" },
  { token: "ink-900", use: "Sections, cards" },
  { token: "ink-850", use: "Raised surfaces, nav" },
  { token: "ink-800", use: "Secondary buttons, active tab" },
  { token: "line-700", use: "Borders, dividers" },
  { token: "dusk-teal-700", use: "Hero start, info panels" },
  { token: "dusk-teal-500", use: "Muted accents" },
  { token: "haze-400", use: "Gradient middle" },
  { token: "ember-500", use: "Primary accent" },
  { token: "ember-600", use: "Accent hover" },
  { token: "ember-300", use: "Accent on dark" },
  { token: "text-100", use: "Primary text" },
  { token: "text-300", use: "Secondary text" },
  { token: "text-500", use: "Muted text" },
  { token: "safe-500", use: "Safe, active" },
  { token: "warn-500", use: "Suspicious" },
  { token: "danger-500", use: "Scam" },
  { token: "info-500", use: "Neutral info" },
] as const;

export const SAMPLE_FLAGS: RedFlag[] = [
  { quote: "आपके नाम पर गिरफ्तारी वारंट है", reason: "Police never arrest anyone over a phone call." },
  { quote: "OTP बता दीजिए", reason: "No bank or officer ever asks for your OTP." },
];

const BASE: Policy = {
  id: 1,
  member_id: 1,
  type: "weather",
  peril: "cyclone",
  district: "Puri",
  coverage_amount: 10000,
  weekly_premium: 151,
  discount_pct: 6,
  weekly_income: 4000,
  trigger_threshold: { field: "wind_gusts_10m_max", threshold: 85, unit: "km/h" },
  status: "quoted",
  refusal_reason: null,
  quote_text: "ଆପଣଙ୍କ ₹10000 ବାତ୍ୟା ସୁରକ୍ଷା ପାଇଁ ସପ୍ତାହକୁ ₹151 ଲାଗିବ।",
  audio_file: null,
  activated_at: null,
  expires_at: null,
  created_at: "2026-12-12T10:00:00Z",
};

export const SAMPLE_QUOTE = BASE;
export const SAMPLE_REFUSAL: Policy = {
  ...BASE,
  id: 2,
  peril: "heatwave",
  district: "Mayurbhanj",
  status: "refused",
  refusal_reason: "UNAFFORDABLE",
  quote_text: "Sorry, this cover would cost more than you can comfortably pay each week.",
};
