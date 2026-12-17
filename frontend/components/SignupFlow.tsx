"use client";

import { useState, type FormEvent, type ReactNode } from "react";

import { FormError } from "@/components/FormError";
import { OtpInput } from "@/components/OtpInput";
import { LOCAL_PHONE_DIGITS, PhoneInput } from "@/components/PhoneInput";
import { PinInput } from "@/components/PinInput";
import { fieldClass, labelClass, primaryButtonClass } from "@/components/ui";
import { describeError } from "@/lib/describeError";
import type { ConfirmOtp } from "@/lib/firebase";
import type { Language, RegisterRequest } from "@/types/api";

export const OTP_LENGTH = 6;
export const RECAPTCHA_CONTAINER_ID = "recaptcha-container";

const LANGUAGES: { value: Language; label: string }[] = [
  { value: "hi", label: "हिन्दी (Hindi)" },
  { value: "en", label: "English" },
];

export interface SignupFlowProps {
  countryCode: string;
  pinMinLength: number;
  pinMaxLength: number;
  sendOtp: (phoneE164: string, containerId: string) => Promise<ConfirmOtp>;
  register: (body: RegisterRequest) => Promise<void>;
  onDone: () => void;
}

type Step = { kind: "phone" } | { kind: "otp"; confirm: ConfirmOtp } | { kind: "details"; idToken: string };

const input = fieldClass;
const primary = primaryButtonClass;

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className={labelClass}>{label}</span>
      {children}
    </label>
  );
}

export function SignupFlow({ countryCode, pinMinLength, pinMaxLength, sendOtp, register, onDone }: SignupFlowProps) {
  const [step, setStep] = useState<Step>({ kind: "phone" });
  const [phone, setPhone] = useState("");
  const [otp, setOtp] = useState("");
  const [name, setName] = useState("");
  const [pin, setPin] = useState("");
  const [pinAgain, setPinAgain] = useState("");
  const [familyName, setFamilyName] = useState("");
  const [district, setDistrict] = useState("");
  const [language, setLanguage] = useState<Language>("hi");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (err) {
      console.error("[raksha] signup step failed", err);
      setError(describeError(err));
    } finally {
      setBusy(false);
    }
  }

  const onPhone = (e: FormEvent) => {
    e.preventDefault();
    void run(async () => {
      const confirm = await sendOtp(`${countryCode}${phone}`, RECAPTCHA_CONTAINER_ID);
      setStep({ kind: "otp", confirm });
    });
  };

  const onOtp = (e: FormEvent) => {
    e.preventDefault();
    if (step.kind !== "otp") return;
    void run(async () => setStep({ kind: "details", idToken: await step.confirm(otp) }));
  };

  const pinValid = pin.length >= pinMinLength && pin.length <= pinMaxLength;
  const pinsMatch = pin === pinAgain;
  const detailsReady = name.trim() && familyName.trim() && district.trim() && pinValid && pinsMatch;

  const onDetails = (e: FormEvent) => {
    e.preventDefault();
    if (step.kind !== "details") return;
    void run(async () => {
      await register({
        firebase_id_token: step.idToken,
        name: name.trim(),
        pin,
        family: { name: familyName.trim(), district: district.trim(), preferred_language: language },
      });
      onDone();
    });
  };

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h2 className="text-xl font-semibold">Create your account</h2>
        <p className="mt-1 text-sm text-text-500">Step {step.kind === "phone" ? 1 : step.kind === "otp" ? 2 : 3} of 3 · {step.kind === "phone" ? "Verify your mobile" : step.kind === "otp" ? "Enter the SMS code" : "Your details"}</p>
      </div>
      {step.kind === "phone" && (
        <form onSubmit={onPhone} className="flex flex-col gap-4">
          <PhoneInput countryCode={countryCode} value={phone} onChange={setPhone} disabled={busy} />
          <button type="submit" disabled={phone.length !== LOCAL_PHONE_DIGITS || busy} className={primary}>
            {busy ? "Sending code…" : "Send code"}
          </button>
        </form>
      )}
      {step.kind === "otp" && (
        <form onSubmit={onOtp} className="flex flex-col gap-4">
          <OtpInput value={otp} onChange={setOtp} length={OTP_LENGTH} disabled={busy} />
          <button type="submit" disabled={otp.length !== OTP_LENGTH || busy} className={primary}>
            {busy ? "Checking…" : "Verify"}
          </button>
        </form>
      )}
      {step.kind === "details" && (
        <form onSubmit={onDetails} className="flex flex-col gap-4">
          <Field label="Your name">
            <input aria-label="Your name" placeholder="e.g. Sabitri Behera" className={input} value={name}
              onChange={(e) => setName(e.target.value)} maxLength={120} />
          </Field>
          <PinInput label={`Choose a ${pinMinLength}–${pinMaxLength} digit PIN`} value={pin} onChange={setPin}
            maxLength={pinMaxLength} disabled={busy} />
          <PinInput label="Repeat PIN" value={pinAgain} onChange={setPinAgain} maxLength={pinMaxLength} disabled={busy} />
          {pinAgain.length > 0 && !pinsMatch && <p className="text-sm text-warn-500">The PINs don&apos;t match.</p>}
          <Field label="Family name">
            <input aria-label="Family name" placeholder="e.g. Behera family" className={input} value={familyName}
              onChange={(e) => setFamilyName(e.target.value)} maxLength={120} />
          </Field>
          <Field label="District">
            <input aria-label="District" placeholder="e.g. New Delhi" className={input} value={district}
              onChange={(e) => setDistrict(e.target.value)} maxLength={80} />
          </Field>
          <Field label="Preferred language">
            <select aria-label="Language" className={input} value={language}
              onChange={(e) => setLanguage(e.target.value as Language)}>
              {LANGUAGES.map((l) => <option key={l.value} value={l.value}>{l.label}</option>)}
            </select>
          </Field>
          <button type="submit" disabled={!detailsReady || busy} className={primary}>
            {busy ? "Creating account…" : "Create account"}
          </button>
        </form>
      )}
      <FormError message={error} />
      <div id={RECAPTCHA_CONTAINER_ID} />
    </div>
  );
}
