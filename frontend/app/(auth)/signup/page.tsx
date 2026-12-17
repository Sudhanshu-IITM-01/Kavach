"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";

import { SignupFlow } from "@/components/SignupFlow";
import { linkClass } from "@/components/ui";
import { DEMO_OTP_CODE } from "@/lib/localDemo";
import { config, isLocalDemo, sendSignupOtp, useAuthStore } from "@/lib/session";

export default function SignupPage() {
  const router = useRouter();
  const register = useAuthStore((s) => s.register);

  return (
    <div data-auth="signup" className="auth-enter flex flex-col gap-5">
      <SignupFlow
        countryCode={config.phoneCountryCode}
        pinMinLength={config.pinMinLength}
        pinMaxLength={config.pinMaxLength}
        sendOtp={sendSignupOtp}
        register={register}
        onDone={() => router.replace("/home")}
      />
      {isLocalDemo && (
        <p className="rounded-xl border border-line-700 bg-ink-850 px-3 py-2 text-center text-xs text-text-300">
          Demo mode active: enter any 10-digit number and use OTP <b>{DEMO_OTP_CODE}</b>.
        </p>
      )}
      <p className="text-center text-sm text-text-500">
        Already registered? <Link href="/login" className={linkClass}>Log in</Link>
      </p>
    </div>
  );
}
