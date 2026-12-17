"use client";

import { onlyDigits } from "@/components/digits";
import { fieldClass, labelClass } from "@/components/ui";

interface PinInputProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  maxLength: number;
  disabled?: boolean;
}

export function PinInput({ label, value, onChange, maxLength, disabled }: PinInputProps) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className={labelClass}>{label}</span>
      <input
        aria-label={label}
        className={`${fieldClass} text-xl tracking-[0.4em]`}
        type="password"
        autoComplete="current-password"
        inputMode="numeric"
        maxLength={maxLength}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(onlyDigits(e.target.value, maxLength))}
      />
    </label>
  );
}
