import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "@astryxdesign/core/reset.css";
import "@astryxdesign/core/astryx.css";
import { Theme } from "@astryxdesign/core/theme";
import { themes, defaultThemeSlug } from "../astryx-themes";
import { BrandThemeProvider } from "@/lib/theme";
import "./globals.css";

const geist = Geist({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

const geistMono = Geist_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Business Copilot AI — Invoice Scanner, SKU Mapping & Analytics",
  description: "Scan supplier invoices and stock statements, map vendor SKUs to a master catalog, and query inventory and sales data accurately.",
  icons: { icon: "/logo.png" },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-theme="dark" className={`${geist.variable} ${geistMono.variable}`}>
      <body className="min-h-screen antialiased bg-[#141415] text-[#ededed]">
        <BrandThemeProvider>
          <Theme theme={themes[defaultThemeSlug]}>{children}</Theme>
        </BrandThemeProvider>
      </body>
    </html>
  );
}
