"use client";

import { createContext, useContext } from "react";

export interface BrandTheme {
  key: "amethyst";
  name: string;
  heroBg: string;
  railBg: string;
  accentText: string;
  gradientBtn: string;
  badgeBg: string;
  glowClass: string;
  cardBorder: string;
}

export const AMETHYST_THEME: BrandTheme = {
  key: "amethyst",
  name: "Amethyst Gold",
  heroBg: "bg-[#0B0713]",
  railBg: "bg-gradient-to-b from-[#0B0713] via-[#140D24] to-[#08050E]",
  accentText: "from-purple-400 via-fuchsia-300 to-amber-300",
  gradientBtn: "bg-gradient-to-r from-purple-600 via-fuchsia-600 to-amber-500 shadow-purple-600/35",
  badgeBg: "bg-purple-500/15 border-amber-300/30 text-amber-200",
  glowClass: "bg-purple-600/25",
  cardBorder: "border-purple-400/25",
};

const BrandThemeContext = createContext<{ brandTheme: BrandTheme }>({
  brandTheme: AMETHYST_THEME,
});

export function BrandThemeProvider({ children }: { children: React.ReactNode }) {
  return (
    <BrandThemeContext.Provider value={{ brandTheme: AMETHYST_THEME }}>
      {children}
    </BrandThemeContext.Provider>
  );
}

export function useBrandTheme() {
  return useContext(BrandThemeContext);
}
