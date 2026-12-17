"use client";

import { SignedIn } from "@/components/SignedIn";
import { useAuthStore } from "@/lib/session";
import { RescueScreen } from "@/screens/RescueScreen";

export default function RescuePage() {
  return (
    <SignedIn useAuth={useAuthStore}>
      <RescueScreen />
    </SignedIn>
  );
}
