import type { Metadata } from "next";
import { Fira_Code, Fira_Sans } from "next/font/google";
import "@astryxdesign/core/reset.css";
import "@astryxdesign/core/astryx.css";
import { Theme } from "@astryxdesign/core/theme";
import { themes, defaultThemeSlug } from "../astryx-themes";
import { BrandThemeProvider } from "@/lib/theme";
import "./globals.css";

const firaSans = Fira_Sans({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700"],
  variable: "--font-sans",
  display: "swap",
});

const firaCode = Fira_Code({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Business Copilot AI — 3D Operations, Automapping & Invoice AI",
  description: "Multi-tenant business analytics, B2B/B2C item automapping, invoice MRP/GST scanner & Business Copilot",
  icons: { icon: "/logo.png" },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${firaSans.variable} ${firaCode.variable}`}>
      <body className="min-h-screen antialiased bg-[#F8FAFC] text-[#0F172A]">
        <BrandThemeProvider>
          <Theme theme={themes[defaultThemeSlug]}>{children}</Theme>
        </BrandThemeProvider>
      </body>
    </html>
  );
}
