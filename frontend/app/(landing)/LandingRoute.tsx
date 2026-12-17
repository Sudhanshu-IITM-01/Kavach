"use client";

import { useAuthStore } from "@/lib/session";
import { LandingScreen } from "@/screens/LandingScreen";

export function LandingRoute() {
  return <LandingScreen useAuth={useAuthStore} />;
}
