"use client";

import { createContext, useContext, useEffect, useState } from "react";

export type BrandThemeKey = "sapphire" | "emerald";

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
}

export const BRAND_THEMES: Record<BrandThemeKey, BrandTheme> = {
  sapphire: {
    key: "sapphire",
    name: "Midnight Sapphire",
    tagline: "Deep Navy + Electric Cyan",
    swatchA: "#020617",
    swatchB: "#06B6D4",
    heroBg: "bg-[#020617]",
    railBg: "bg-gradient-to-b from-[#020617] via-[#0F172A] to-[#0B1120]",
    accentText: "from-cyan-300 via-blue-400 to-indigo-300",
    gradientBtn: "bg-gradient-to-r from-blue-600 via-indigo-600 to-cyan-500 shadow-blue-600/30",
    badgeBg: "bg-cyan-500/15 border-cyan-400/30 text-cyan-200",
    glowClass: "bg-cyan-500/20",
  },
  emerald: {
    key: "emerald",
    name: "Royal Emerald",
    tagline: "Forest Slate + Emerald Gold",
    swatchA: "#041E19",
    swatchB: "#10B981",
    heroBg: "bg-[#041E19]",
    railBg: "bg-gradient-to-b from-[#041E19] via-[#062E26] to-[#031713]",
    accentText: "from-emerald-300 via-teal-300 to-amber-300",
    gradientBtn: "bg-gradient-to-r from-emerald-600 via-teal-600 to-amber-500 shadow-emerald-600/30",
    badgeBg: "bg-emerald-500/15 border-emerald-400/30 text-emerald-200",
    glowClass: "bg-emerald-500/20",
  },
};

interface ThemeContextValue {
  brandTheme: BrandTheme;
  themeKey: BrandThemeKey;
  setThemeKey: (key: BrandThemeKey) => void;
}

const BrandThemeContext = createContext<ThemeContextValue>({
  brandTheme: BRAND_THEMES.sapphire,
  themeKey: "sapphire",
  setThemeKey: () => {},
});

export function BrandThemeProvider({ children }: { children: React.ReactNode }) {
  const [themeKey, setThemeKeyState] = useState<BrandThemeKey>("sapphire");

  useEffect(() => {
    const saved = localStorage.getItem("copilot_brand_theme");
    if (saved === "sapphire" || saved === "emerald") {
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
      {(["sapphire", "emerald"] as BrandThemeKey[]).map((k) => {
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
                  ? "bg-white text-slate-900 shadow-xs"
                  : "bg-slate-900 text-white shadow-xs"
                : dark
                ? "text-slate-200 hover:text-white"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <span
              className="h-2.5 w-2.5 rounded-full border border-white/40"
              style={{ background: `linear-gradient(135deg, ${t.swatchA}, ${t.swatchB})` }}
            />
            <span className="hidden sm:inline">{t.name.split(" ")[1]}</span>
          </button>
        );
      })}
    </div>
  );
}
