export const DEVICE_REDACTED_NUMBER = "[REDACTED_NUMBER]";
export const DEVICE_REDACTED_UPI_ID = "[UPI_ID]";
export const DEVICE_REDACTED_EMAIL = "[EMAIL]";

const DEVICE_EMAIL_PATTERN =
  /(?<![\p{L}\p{N}._%+-])[a-zA-Z0-9._%+-]{1,64}@[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)*\.[a-zA-Z]{2,63}(?![\p{L}\p{N}_-])/gu;

// NPCI VPA shape: 2-256 chars of [a-zA-Z0-9._-] then @ then 2-64 letters.
const DEVICE_UPI_ID_PATTERN =
  /(?<![\p{L}\p{N}._-])[a-zA-Z0-9._-]{2,256}@[a-zA-Z]{2,64}(?![\p{L}\p{N}_-])/gu;

const DEVICE_DIGIT_PATTERN = /\b\d{10,18}\b/g;

export type MaskSource = "device" | "prune";

export type DeviceMaskKind = "account_or_utr" | "upi_id" | "email";

export interface DeviceMaskSpan {
  kind: DeviceMaskKind;
  original: string;
  replacement: string;
  source: "device";
}

export interface DeviceMaskResult {
  masked: string;
  spans: DeviceMaskSpan[];
}

export interface SensitiveFields {
  utr: string | null;
  bankName: string | null;
  scammerContact: string | null;
  messageText: string | null;
}

export interface AttributedSegment {
  text: string;
  source: MaskSource | "plain";
}

function replaceAndRecord(
  text: string,
  pattern: RegExp,
  kind: DeviceMaskKind,
  replacement: string,
  spans: DeviceMaskSpan[],
): string {
  return text.replace(pattern, (match) => {
    spans.push({
      kind,
      original: match,
      replacement,
      source: "device",
    });
    return replacement;
  });
}

export function maskDeviceSensitive(text: string): DeviceMaskResult {
  const spans: DeviceMaskSpan[] = [];
  // Order matters: emails first (so domain dots aren't partially matched as UPI IDs),
  // then UPI IDs (so 10-digit phone@psp isn't split into [REDACTED_NUMBER]@psp),
  // then 10-18 digit numbers.
  let masked = replaceAndRecord(
    text,
    DEVICE_EMAIL_PATTERN,
    "email",
    DEVICE_REDACTED_EMAIL,
    spans,
  );
  masked = replaceAndRecord(
    masked,
    DEVICE_UPI_ID_PATTERN,
    "upi_id",
    DEVICE_REDACTED_UPI_ID,
    spans,
  );
  masked = replaceAndRecord(
    masked,
    DEVICE_DIGIT_PATTERN,
    "account_or_utr",
    DEVICE_REDACTED_NUMBER,
    spans,
  );
  return { masked, spans };
}

/**
 * Masks the four user-supplied packet fields on-device and returns the
 * deduplicated kinds of spans that were redacted.
 */
export function maskDeviceSensitiveFields(fields: SensitiveFields): {
  masked: SensitiveFields;
  kinds: DeviceMaskKind[];
} {
  const kinds = new Set<DeviceMaskKind>();
  const maskOne = (val: string | null): string | null => {
    if (!val) return val;
    const out = maskDeviceSensitive(val);
    for (const span of out.spans) {
      kinds.add(span.kind);
    }
    return out.masked;
  };
  return {
    masked: {
      utr: maskOne(fields.utr),
      bankName: maskOne(fields.bankName),
      scammerContact: maskOne(fields.scammerContact),
      messageText: maskOne(fields.messageText),
    },
    kinds: [...kinds],
  };
}

const PRUNE_TOKEN_PATTERN =
  /(\[REDACTED_[A-Z0-9_]+\]|\[UPI_ID\]|\[EMAIL\]|⟦PRN_[^⟧]+⟧)/g;

const DEVICE_TOKENS: ReadonlySet<string> = new Set([
  DEVICE_REDACTED_NUMBER,
  DEVICE_REDACTED_UPI_ID,
  DEVICE_REDACTED_EMAIL,
]);

/**
 * Splits a masked string into plain, device-masked, and Prune-shield-masked segments.
 * Never attributes [REDACTED_NUMBER] to Prune when it was already masked on the device.
 */
export function buildMaskAttribution(
  raw: string,
  deviceMasked: string,
  serverMasked: string,
  pruneRedactedKinds: readonly string[],
): AttributedSegment[] {
  if (!serverMasked) return [];

  const hasDeviceMask = raw !== deviceMasked;
  const hasPruneMask =
    serverMasked !== deviceMasked || pruneRedactedKinds.length > 0;

  const segments: AttributedSegment[] = [];
  let cursor = 0;

  PRUNE_TOKEN_PATTERN.lastIndex = 0;
  for (const match of serverMasked.matchAll(PRUNE_TOKEN_PATTERN)) {
    const idx = match.index ?? 0;
    if (idx > cursor) {
      segments.push({ text: serverMasked.slice(cursor, idx), source: "plain" });
    }
    const token = match[0];
    const isDeviceToken = DEVICE_TOKENS.has(token) && hasDeviceMask;
    const source: MaskSource | "plain" = isDeviceToken
      ? "device"
      : hasPruneMask
        ? "prune"
        : "plain";
    segments.push({ text: token, source });
    cursor = idx + token.length;
  }

  if (cursor < serverMasked.length) {
    segments.push({ text: serverMasked.slice(cursor), source: "plain" });
  }
  return segments;
}
