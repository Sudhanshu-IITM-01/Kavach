/** Keep only ASCII digits, up to maxLength. Used by the PIN, OTP and phone fields (also handles paste). */
export const onlyDigits = (value: string, maxLength: number): string => value.replace(/[^0-9]/g, "").slice(0, maxLength);
