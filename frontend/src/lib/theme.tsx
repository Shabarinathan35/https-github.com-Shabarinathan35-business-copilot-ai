"use client";

import { createContext, useContext, useEffect, useState } from "react";

export type BrandThemeKey = "amethyst" | "sapphire";

export interface BrandTheme {
  key: BrandThemeKey;
  name: string;
  tagline: string;
  swatchA: string;
  swatchB: string;
  heroBg: string;
  railBg: string;
  accentText: string;
  gradientBtn: string;
  badgeBg: string;
  glowClass: string;
  cardBorder: string;
}

export const BRAND_THEMES: Record<BrandThemeKey, BrandTheme> = {
  amethyst: {
    key: "amethyst",
    name: "Amethyst Gold",
    tagline: "Obsidian Violet + Warm Gold",
    swatchA: "#A855F7",
    swatchB: "#F59E0B",
    heroBg: "bg-[#0B0713]",
    railBg: "bg-gradient-to-b from-[#0B0713] via-[#140D24] to-[#08050E]",
    accentText: "from-purple-400 via-fuchsia-300 to-amber-300",
    gradientBtn: "bg-gradient-to-r from-purple-600 via-fuchsia-600 to-amber-500 shadow-purple-600/35",
    badgeBg: "bg-purple-500/15 border-amber-300/30 text-amber-200",
    glowClass: "bg-purple-600/25",
    cardBorder: "border-purple-400/25",
  },
  sapphire: {
    key: "sapphire",
    name: "Midnight Sapphire",
    tagline: "Deep Navy + Electric Cyan",
    swatchA: "#020617",
    swatchB: "#06B6D4",
    heroBg: "bg-[#020617]",
    railBg: "bg-gradient-to-b from-[#020617] via-[#0F172A] to-[#0B1120]",
    accentText: "from-cyan-300 via-blue-400 to-indigo-300",
    gradientBtn: "bg-gradient-to-r from-blue-600 via-indigo-600 to-cyan-500 shadow-blue-600/35",
    badgeBg: "bg-cyan-500/15 border-cyan-400/30 text-cyan-200",
    glowClass: "bg-cyan-500/20",
    cardBorder: "border-cyan-400/25",
  },
};

interface ThemeContextValue {
  brandTheme: BrandTheme;
  themeKey: BrandThemeKey;
  setThemeKey: (key: BrandThemeKey) => void;
}

const BrandThemeContext = createContext<ThemeContextValue>({
  brandTheme: BRAND_THEMES.amethyst,
  themeKey: "amethyst",
  setThemeKey: () => {},
});

export function BrandThemeProvider({ children }: { children: React.ReactNode }) {
  const [themeKey, setThemeKeyState] = useState<BrandThemeKey>("amethyst");

  useEffect(() => {
    const saved = localStorage.getItem("copilot_brand_theme");
    if (saved === "amethyst" || saved === "sapphire") {
      setThemeKeyState(saved);
    }
  }, []);

  function setThemeKey(key: BrandThemeKey) {
    setThemeKeyState(key);
    localStorage.setItem("copilot_brand_theme", key);
  }

  return (
    <BrandThemeContext.Provider value={{ brandTheme: BRAND_THEMES[themeKey], themeKey, setThemeKey }}>
      {children}
    </BrandThemeContext.Provider>
  );
}

export function useBrandTheme() {
  return useContext(BrandThemeContext);
}

export function ThemeSwitcher({ dark = true }: { dark?: boolean }) {
  const { themeKey, setThemeKey } = useBrandTheme();
  return (
    <div
      className={`inline-flex items-center gap-1 rounded-full p-1 border ${
        dark ? "bg-white/10 border-white/15" : "bg-slate-100 border-slate-200"
      }`}
      role="group"
      aria-label="Color theme selector"
    >
      {(["amethyst", "sapphire"] as BrandThemeKey[]).map((k) => {
        const t = BRAND_THEMES[k];
        const active = themeKey === k;
        return (
          <button
            key={k}
            type="button"
            onClick={() => setThemeKey(k)}
            title={`${t.name} (${t.tagline})`}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold transition cursor-pointer ${
              active
                ? dark
                  ? "bg-white/20 text-white shadow-xs ring-1 ring-white/30"
                  : "bg-slate-900 text-white shadow-xs"
                : dark
                ? "text-slate-300 hover:text-white"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <span
              className="h-2.5 w-2.5 rounded-full border border-white/40"
              style={{ background: `linear-gradient(135deg, ${t.swatchA}, ${t.swatchB})` }}
            />
            <span className="hidden sm:inline">{t.name.split(" ")[0]}</span>
          </button>
        );
      })}
    </div>
  );
}
