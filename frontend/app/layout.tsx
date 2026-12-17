import type { Metadata } from "next";
import { Instrument_Serif, Inter, Noto_Sans_Devanagari, Plus_Jakarta_Sans } from "next/font/google";

import { ErrorToast } from "@/components/ErrorToast";
import { siteOrigin } from "@/lib/site";
import "./globals.css";

const display = Plus_Jakarta_Sans({ variable: "--font-jakarta", weight: ["500", "600", "700", "800"], subsets: ["latin"] });
const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });
const serif = Instrument_Serif({ variable: "--font-instrument", weight: "400", style: ["normal", "italic"], subsets: ["latin"] });
const devanagari = Noto_Sans_Devanagari({ variable: "--font-noto-devanagari", subsets: ["devanagari"] });

const DESCRIPTION =
  "A voice-first safety net for Indian families: it catches scam calls and pays weekly weather cover into the family wallet, in Hindi or English.";

export const metadata: Metadata = {
  metadataBase: siteOrigin(),
  title: "Kavach",
  description: DESCRIPTION,
  // The share card image comes from app/opengraph-image.tsx.
  openGraph: { type: "website", siteName: "Kavach", title: "Kavach · Some voices lie. Kavach hears them.", description: DESCRIPTION },
  twitter: { card: "summary_large_image" },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  const fonts = [display, inter, serif, devanagari].map((f) => f.variable).join(" ");
  return (
    <html lang="en" className={`${fonts} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        {children}
        <ErrorToast />
      </body>
    </html>
  );
}
