/** Shared class names so every control, panel and button shares Kavach's daylight fintech tokens. */
export const fieldClass =
  "w-full rounded-xl border border-line-700 bg-ink-900 px-3.5 py-2.5 text-text-100 placeholder:text-text-500 shadow-xs " +
  "transition-all focus:border-ember-500 focus:ring-2 focus:ring-ember-500/15 focus:outline-none disabled:opacity-60";
export const labelClass = "text-xs font-semibold uppercase tracking-wide text-text-300";
export const primaryButtonClass =
  "w-full rounded-xl bg-ember-500 px-4 py-2.5 font-semibold text-ink-900 shadow-sm transition-all hover:bg-ember-600 active:scale-[0.99] " +
  "disabled:cursor-not-allowed disabled:bg-ink-800 disabled:text-text-500 disabled:shadow-none";
export const inlinePrimaryButtonClass =
  "rounded-full bg-ember-500 px-4 py-2 font-semibold text-ink-900 shadow-sm transition-all hover:bg-ember-600 active:scale-[0.98] " +
  "disabled:cursor-not-allowed disabled:bg-ink-800 disabled:text-text-500 disabled:shadow-none";
export const secondaryButtonClass =
  "rounded-full border border-line-700 bg-ink-900 px-4 py-2 text-sm font-medium text-text-100 shadow-xs transition-all hover:border-ember-500/50 hover:bg-ink-850 " +
  "disabled:cursor-not-allowed disabled:opacity-50";
export const linkClass = "font-medium text-ember-600 underline-offset-4 hover:underline";
export const panelClass = "dash-card p-5";
export const headingClass = "font-display text-xl text-text-100";
export const mutedClass = "text-sm text-text-500";

export const rupees = (amount: number): string => `₹${Math.round(amount).toLocaleString("en-IN")}`;
export const shortDate = (iso: string): string =>
  new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
