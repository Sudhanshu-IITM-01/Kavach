"use client";

import { onlyDigits } from "@/components/digits";
import { labelClass } from "@/components/ui";

export const LOCAL_PHONE_DIGITS = 10;

interface PhoneInputProps {
  countryCode: string;
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}

export function PhoneInput({ countryCode, value, onChange, disabled }: PhoneInputProps) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className={labelClass}>Mobile number</span>
      <div className="flex items-stretch overflow-hidden rounded-xl border border-line-700 bg-ink-850 focus-within:border-ember-500">
        <span className="flex items-center border-r border-line-700 px-3 text-text-300">{countryCode}</span>
        <input
          aria-label="Mobile number"
          className="flex-1 bg-transparent px-3 py-2.5 text-lg tracking-wider text-text-100 placeholder:text-text-500 focus:outline-none"
          placeholder="98765 43210"
          type="tel"
          autoComplete="tel-national"
          inputMode="numeric"
          maxLength={LOCAL_PHONE_DIGITS}
          value={value}
          disabled={disabled}
          onChange={(e) => onChange(onlyDigits(e.target.value, LOCAL_PHONE_DIGITS))}
        />
      </div>
    </label>
  );
}
