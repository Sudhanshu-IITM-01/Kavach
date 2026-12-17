"use client";

import { onlyDigits } from "@/components/digits";
import { fieldClass, labelClass } from "@/components/ui";

interface OtpInputProps {
  value: string;
  onChange: (value: string) => void;
  length: number;
  disabled?: boolean;
}

export function OtpInput({ value, onChange, length, disabled }: OtpInputProps) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className={labelClass}>{length}-digit code sent by SMS</span>
      <input
        aria-label="One-time code"
        className={`${fieldClass} text-center text-2xl tracking-[0.5em]`}
        autoComplete="one-time-code"
        inputMode="numeric"
        maxLength={length}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(onlyDigits(e.target.value, length))}
      />
    </label>
  );
}
