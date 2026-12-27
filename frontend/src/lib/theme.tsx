"use client";

import { createContext, useContext } from "react";

export interface BrandTheme {
  key: "graphite";
  name: string;
  heroBg: string;
  railBg: string;
  accentText: string;
  gradientBtn: string;
  badgeBg: string;
  glowClass: string;
  cardBorder: string;
}

// Unslop graphite ledger system: quiet neutral surfaces + single warm amber accent
export const GRAPHITE_THEME: BrandTheme = {
  key: "graphite",
  name: "Graphite Amber",
  heroBg: "bg-[#141415]",
  railBg: "bg-[#0f0f10]",
  accentText: "text-[#e5a93c]",
  gradientBtn: "bg-[#ededed] text-[#141415] hover:bg-white",
  badgeBg: "bg-[#232325] border-white/[0.08] text-[#a1a1a6]",
  glowClass: "bg-transparent",
  cardBorder: "border-white/[0.08]",
};

const BrandThemeContext = createContext<{ brandTheme: BrandTheme }>({
  brandTheme: GRAPHITE_THEME,
});

export function BrandThemeProvider({ children }: { children: React.ReactNode }) {
  return (
    <BrandThemeContext.Provider value={{ brandTheme: GRAPHITE_THEME }}>
      {children}
    </BrandThemeContext.Provider>
  );
}

export function useBrandTheme() {
  return useContext(BrandThemeContext);
}
