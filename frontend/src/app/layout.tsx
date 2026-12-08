import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Business Copilot AI",
  description: "Multi-tenant open-source business analytics & AI SQL copilot",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
