import type { IconName } from "@/components/shell/icons";

export const NAV: readonly { href: string; label: string; icon: IconName }[] = [
  { href: "/home", label: "Home", icon: "home" },
  { href: "/shield", label: "Scam Shield", icon: "shield" },
  { href: "/moderate", label: "Indic Studio", icon: "moderate" },
  { href: "/escalations", label: "Escalations", icon: "escalations" },
  { href: "/benchmark", label: "Benchmark", icon: "benchmark" },
  { href: "/rescue", label: "1930 Rescue", icon: "rescue" },
  { href: "/cover", label: "Cover", icon: "cover" },
  { href: "/wallet", label: "Wallet", icon: "wallet" },
  { href: "/family", label: "Family", icon: "family" },
  { href: "/info", label: "Info", icon: "info" },
];

export const isActive = (pathname: string | null, href: string): boolean =>
  pathname !== null && (pathname === href || pathname.startsWith(`${href}/`));

/** Page title shown in the top bar for a path. */
export const titleFor = (pathname: string | null): string =>
  NAV.find((item) => isActive(pathname, item.href))?.label ?? "Kavach";
