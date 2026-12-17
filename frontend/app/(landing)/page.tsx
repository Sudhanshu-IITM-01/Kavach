import type { Metadata } from "next";

import { LandingRoute } from "./LandingRoute";

export const metadata: Metadata = {
  title: "Kavach · Some voices lie. Kavach hears them.",
  description:
    "A voice-first safety net for Indian families: it catches scam calls and pays weekly weather cover into the family wallet, in Hindi or English.",
  // No openGraph here: a page-level openGraph replaces the layout's (and its share image) instead of merging.
  alternates: { canonical: "/" },
};

export default function Landing() {
  return <LandingRoute />;
}
