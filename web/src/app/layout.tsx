import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Inter, JetBrains_Mono } from "next/font/google";
import { SiteFooter, SiteHeader, THEME_SCRIPT } from "@/components/ui";
import "./globals.css";
import styles from "./layout.module.css";

// variable fonts: for fixed weights Google sometimes returns font URLs that next/font cannot parse
const inter = Inter({ subsets: ["latin", "cyrillic"], variable: "--font-inter", display: "swap" });
const bricolage = Bricolage_Grotesque({ subsets: ["latin"], variable: "--font-bricolage", display: "swap" });
const jetbrains = JetBrains_Mono({ subsets: ["latin", "cyrillic"], variable: "--font-jetbrains", display: "swap" });

export const metadata: Metadata = {
  title: "Zatoll: shielded pay per call for APIs",
  description:
    "An HTTP 402 paywall for APIs. AI agents pay for each call in shielded ZEC, with no account, API key or card.",
};

export const viewport: Viewport = { width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    // the script below sets data-theme before React starts
    <html lang="en" className={`${inter.variable} ${bricolage.variable} ${jetbrains.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body>
        <a href="#content" className={styles.skip}>
          Skip to content
        </a>
        <SiteHeader />
        <div id="content" tabIndex={-1} className={styles.content}>
          {children}
        </div>
        <SiteFooter />
      </body>
    </html>
  );
}
