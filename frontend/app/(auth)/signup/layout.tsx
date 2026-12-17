import type { Metadata } from "next";

export const metadata: Metadata = { title: "Create your account · Kavach", alternates: { canonical: "/signup" } };

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
