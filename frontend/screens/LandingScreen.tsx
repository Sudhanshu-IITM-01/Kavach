"use client";

import { useEffect } from "react";

import type { UseAuth } from "@/components/AuthGuard";
import { CallStory, StormStory } from "@/components/landing/Chapters";
import { Hero } from "@/components/landing/Hero";
import { LandingNav } from "@/components/landing/LandingNav";
import { Closing, CoverRing, HowItWorks, Languages } from "@/components/landing/Sections";

/** The public front door at "/": Raksha's story as a scroll, at dusk. It restores a session if there is one (so a
 *  signed-in visitor gets "Open your dashboard"); otherwise it offers sign-up and log-in. */
export function LandingScreen({ useAuth }: { useAuth: UseAuth }) {
  const status = useAuth((s) => s.status);
  const bootstrap = useAuth((s) => s.bootstrap);
  useEffect(() => {
    void bootstrap();
  }, [bootstrap]);
  const signedIn = status === "authenticated";
  return (
    <div className="land">
      <div className="dash-wash" aria-hidden />
      <LandingNav signedIn={signedIn} />
      <main>
        <Hero signedIn={signedIn} />
        <CallStory />
        <StormStory />
        <CoverRing />
        <HowItWorks />
        <Languages />
      </main>
      <Closing signedIn={signedIn} />
    </div>
  );
}
