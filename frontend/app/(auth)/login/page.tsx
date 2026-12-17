"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

import { FormError } from "@/components/FormError";
import { LOCAL_PHONE_DIGITS, PhoneInput } from "@/components/PhoneInput";
import { PinInput } from "@/components/PinInput";
import { linkClass, primaryButtonClass } from "@/components/ui";
import { describeError } from "@/lib/describeError";
import { config, useAuthStore } from "@/lib/session";

export default function LoginPage() {
  const router = useRouter();
  const login = useAuthStore((s) => s.login);
  const [phone, setPhone] = useState("");
  const [pin, setPin] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [failures, setFailures] = useState(0);

  const ready = phone.length === LOCAL_PHONE_DIGITS && pin.length >= config.pinMinLength;

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await login({ phone: `${config.phoneCountryCode}${phone}`, pin });
      router.replace("/home");
    } catch (err) {
      setError(describeError(err));
      setFailures((n) => n + 1);
      setPin("");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} data-auth="login" className="auth-enter flex flex-col gap-4">
      <div>
        <h2 className="text-2xl font-semibold">Log in</h2>
        <p className="mt-1 text-sm text-text-500">Use your mobile number and PIN.</p>
      </div>
      <PhoneInput countryCode={config.phoneCountryCode} value={phone} onChange={setPhone} disabled={busy} />
      <PinInput label="PIN" value={pin} onChange={setPin} maxLength={config.pinMaxLength} disabled={busy} />
      <div key={failures} className={error ? "auth-shake" : undefined}>
        <FormError message={error} />
      </div>
      <button type="submit" disabled={!ready || busy} className={primaryButtonClass}>
        {busy ? "Logging in…" : "Log in"}
      </button>
      <p className="text-center text-sm text-text-500">
        New here? <Link href="/signup" className={linkClass}>Create an account</Link>
      </p>
    </form>
  );
}
