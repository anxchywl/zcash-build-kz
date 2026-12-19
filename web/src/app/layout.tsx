import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import { SiteHeader } from "@/components/ui";
import "./globals.css";

// variable Inter: for fixed weights Google sometimes returns font URLs that next/font cannot parse
const inter = Inter({ subsets: ["latin", "cyrillic"], variable: "--font-inter", display: "swap" });

export const metadata: Metadata = {
  title: { default: "z402: shielded pay per call for APIs", template: "%s, z402" },
  description:
    "An HTTP 402 paywall for APIs. AI agents pay for each call in shielded ZEC, with no account, API key or card.",
};

export const viewport: Viewport = { width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={inter.variable}>
      <body>
        <SiteHeader />
        {children}
      </body>
    </html>
  );
}
