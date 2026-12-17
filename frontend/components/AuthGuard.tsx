"use client";

import { useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";

import type { AuthState } from "@/store/authStore";

export type UseAuth = <T>(selector: (s: AuthState) => T) => T;

interface AuthGuardProps {
  useAuth: UseAuth;
  loginPath: string;
  children: ReactNode;
}

/**
 * Layout-level guard: restores the session from the refresh cookie and sends a signed-out user to the login page.
 * It always renders {children} (Next.js validates every segment); pages gate their own content with <SignedIn>.
 */
export function AuthGuard({ useAuth, loginPath, children }: AuthGuardProps) {
  const router = useRouter();
  const status = useAuth((s) => s.status);
  const bootstrap = useAuth((s) => s.bootstrap);

  useEffect(() => {
    void bootstrap();
  }, [bootstrap]);

  useEffect(() => {
    if (status === "anonymous") router.replace(loginPath);
  }, [status, router, loginPath]);

  return <>{children}</>;
}
