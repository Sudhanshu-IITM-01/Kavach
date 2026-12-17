import type { PaymentMethod } from "./types";

// Reference formats, checked 9 Dec 2026:
// - UPI: NPCI UPI Circular No. 43 names the "Transaction Reference Number, 12 digit RRN"
//   (npci.org.in/PDF/npci/upi/circular/2018/UPI - Circular No.43.pdf). IMPS RRNs are the
//   same 12 digit ISO 8583 retrieval reference.
// - RTGS: RBI RTGS FAQ (updated 14 Oct 2026): "UTR number is a 22-character code"
//   (rbi.org.in/commonman/Upload/English/FAQs/PDFs/FAQRTGS15102026.pdf).
// - NEFT: RBI publishes no length. Banks issue 16 characters (4 letter IFSC bank code, N,
//   year, day, sequence), so 16 alphanumeric is the bank convention, not an RBI rule.
// - Phone: DoT National Numbering Plan, mobile numbers are 10 digits starting 6 to 9.
// - Account numbers: Indian banks issue 9 to 18 digits (RBI sets no fixed length).
// - UPI ID: NPCI VPA form handle@psp.

export type InputError =
  | "utr.upi"
  | "utr.neft"
  | "utr.rtgs"
  | "utr.other"
  | "amount"
  | "contact";

export type Checked<T> =
  | { ok: true; value: T }
  | { ok: false; error: InputError };

const REF_RULES: Record<PaymentMethod, { re: RegExp; error: InputError }> = {
  UPI: { re: /^\d{12}$/, error: "utr.upi" },
  IMPS: { re: /^\d{12}$/, error: "utr.upi" },
  NEFT: { re: /^[A-Za-z0-9]{16}$/, error: "utr.neft" },
  RTGS: { re: /^[A-Za-z0-9]{22}$/, error: "utr.rtgs" },
  // shortcut: card ARNs and wallet ids vary by issuer; letters and digits, 6 to 30.
  Card: { re: /^[A-Za-z0-9]{6,30}$/, error: "utr.other" },
  Other: { re: /^[A-Za-z0-9]{6,30}$/, error: "utr.other" },
};

// Above 10 crore a typed amount is almost surely a slip of the finger.
export const MAX_AMOUNT_RUPEES = 100_000_000;

const ok = <T>(value: T): Checked<T> => ({ ok: true, value });
const fail = <T>(error: InputError): Checked<T> => ({ ok: false, error });

/** Empty means "not known" and is allowed; only edge spaces are trimmed. */
export function checkReference(
  raw: string,
  method: PaymentMethod,
): Checked<string | null> {
  const v = raw.trim();
  if (!v) return ok(null);
  const rule = REF_RULES[method];
  return rule.re.test(v) ? ok(v.toUpperCase()) : fail(rule.error);
}

export function checkAmount(raw: string): Checked<number | null> {
  const v = raw.trim();
  if (!v) return ok(null);
  // Digits with optional grouping commas (Indian 1,00,000 or 100,000); no sign, no decimals.
  if (!/^\d+(,\d+)*$/.test(v)) return fail("amount");
  const n = Number(v.replaceAll(",", ""));
  return n > 0 && n <= MAX_AMOUNT_RUPEES ? ok(n) : fail("amount");
}

function normalisePhone(raw: string): string | null {
  const m = /^(?:\+91[\s-]?|0)?([6-9]\d{9})$/.exec(raw.trim());
  return m?.[1] ?? null;
}

/** The scammer's mobile number, bank account number or UPI ID. */
export function checkContact(raw: string): Checked<string | null> {
  const v = raw.trim();
  if (!v) return ok(null);
  if (v.includes("@")) {
    return /^[A-Za-z0-9._-]{2,256}@[A-Za-z][A-Za-z0-9]{1,63}$/.test(v)
      ? ok(v)
      : fail("contact");
  }
  const phone = normalisePhone(v);
  if (phone) return ok(phone);
  return /^\d{9,18}$/.test(v) ? ok(v) : fail("contact");
}

export interface ComplaintInput {
  amount: string;
  method: PaymentMethod;
  utr: string;
  scammerContact: string;
}

export interface CheckedComplaint {
  amountRupees: number | null;
  utr: string | null;
  scammerContact: string | null;
}

export function checkComplaint(input: ComplaintInput): {
  value: CheckedComplaint | null;
  errors: Partial<Record<"amount" | "utr" | "scammerContact", InputError>>;
} {
  const amount = checkAmount(input.amount);
  const utr = checkReference(input.utr, input.method);
  const contact = checkContact(input.scammerContact);
  const errors: Partial<
    Record<"amount" | "utr" | "scammerContact", InputError>
  > = {};
  if (!amount.ok) errors.amount = amount.error;
  if (!utr.ok) errors.utr = utr.error;
  if (!contact.ok) errors.scammerContact = contact.error;
  if (!amount.ok || !utr.ok || !contact.ok) return { value: null, errors };
  return {
    value: {
      amountRupees: amount.value,
      utr: utr.value,
      scammerContact: contact.value,
    },
    errors,
  };
}
