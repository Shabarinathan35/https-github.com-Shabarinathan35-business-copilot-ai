"use client";

import { ArrowRight, Sparkles } from "lucide-react";
import { Neural3DCanvas, Tilt3DCard } from "@/components/Scene3D";
import { useBrandTheme } from "@/lib/theme";

interface LandingPageProps {
  onGetStarted: (mode: "register" | "login") => void;
}

const FEATURE_SCENES = [
  {
    id: "automapping",
    src: "/sections/automap-3d.png",
    alt: "AI Item Automapping Universal 3D Engine",
    cta: "Launch AI Item Automapping",
  },
  {
    id: "invoice-reader",
    src: "/sections/invoice-3d.png",
    alt: "Invoice Reader AI Automated 3D Processing",
    cta: "Open Invoice Reader AI",
  },
  {
    id: "business-copilot",
    src: "/sections/copilot-3d.png",
    alt: "Business Copilot AI Interactive 3D Assistant",
    cta: "Ask Business Copilot",
  },
];

export function LandingPage({ onGetStarted }: LandingPageProps) {
  const { brandTheme } = useBrandTheme();

  function scrollTo(id: string) {
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
  }

  return (
    <div className={`min-h-screen ${brandTheme.heroBg} text-white relative overflow-x-hidden`}>
      {/* Live 3D Particle Mesh visible behind transparent PNG scenes */}
      <Neural3DCanvas className="fixed inset-0 w-full h-full opacity-75 pointer-events-none" />

      <div
        aria-hidden="true"
        className={`pointer-events-none fixed -top-28 -left-24 h-96 w-96 rounded-full ${brandTheme.glowClass} blur-3xl animate-pulse-glow`}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed bottom-0 right-0 h-96 w-96 rounded-full bg-amber-500/15 blur-3xl animate-pulse-glow"
      />

      {/* Sticky Top Navigation */}
      <header className="sticky top-0 z-30 backdrop-blur-xl bg-black/45 border-b border-white/10">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <img
              src="/logo.png"
              alt="Business Copilot AI Logo"
              className="h-10 w-10 rounded-xl object-cover shadow-lg ring-1 ring-white/20"
            />
            <div>
              <span className="font-bold tracking-tight text-base block leading-none">Business Copilot AI</span>
              <span className="text-[11px] text-slate-400">3D Operations &amp; Automation Suite</span>
            </div>
          </div>

          <nav className="hidden md:flex items-center gap-6 text-xs font-medium text-slate-300">
            <button type="button" onClick={() => scrollTo("automapping")} className="hover:text-white cursor-pointer">
              01 Automapping
            </button>
            <button type="button" onClick={() => scrollTo("invoice-reader")} className="hover:text-white cursor-pointer">
              02 Invoice Reader
            </button>
            <button type="button" onClick={() => scrollTo("business-copilot")} className="hover:text-white cursor-pointer">
              03 Business Copilot
            </button>
          </nav>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => onGetStarted("login")}
              className="px-4 py-2 rounded-xl border border-white/15 bg-white/5 hover:bg-white/15 text-xs font-semibold transition cursor-pointer"
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => onGetStarted("register")}
              className={`px-4 py-2 rounded-xl ${brandTheme.gradientBtn} hover:brightness-110 text-white text-xs font-semibold shadow-lg transition cursor-pointer`}
            >
              Get Started
            </button>
          </div>
        </div>
      </header>

      <main className="relative z-10 max-w-7xl mx-auto px-6 pb-24 space-y-20">
        {/* Compact Hero */}
        <section className="pt-14 sm:pt-20 text-center max-w-3xl mx-auto space-y-6">
          <div className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border backdrop-blur-md text-xs font-semibold ${brandTheme.badgeBg}`}>
            <Sparkles className="h-3.5 w-3.5" /> All-in-One AI Operations Platform
          </div>

          <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight leading-[1.08]">
            Run Your Entire Business{" "}
            <span className={`bg-gradient-to-r ${brandTheme.accentText} bg-clip-text text-transparent`}>
              in Interactive 3D
            </span>
          </h1>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => onGetStarted("register")}
              className={`inline-flex items-center gap-2 px-6 py-3 rounded-2xl ${brandTheme.gradientBtn} hover:brightness-110 text-white text-sm font-semibold shadow-xl transition cursor-pointer`}
            >
              Launch Your Workspace <ArrowRight className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => onGetStarted("login")}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-2xl border border-white/20 bg-white/5 hover:bg-white/15 text-sm font-semibold transition cursor-pointer"
            >
              Sign In to Existing Org
            </button>
          </div>
        </section>

        {/* Scrollable Full-Image 3D PNG Feature Sections (One by One) */}
        {FEATURE_SCENES.map((scene) => (
          <section key={scene.id} id={scene.id} className="scroll-mt-24">
            <Tilt3DCard intensity={7}>
              <div className="relative rounded-3xl overflow-hidden border border-white/10 bg-transparent">
                <img
                  src={scene.src}
                  alt={scene.alt}
                  className="w-full h-auto object-contain block"
                />
                <div className="p-4 sm:p-6 flex justify-end">
                  <button
                    type="button"
                    onClick={() => onGetStarted("register")}
                    className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-xl ${brandTheme.gradientBtn} hover:brightness-110 text-white text-xs sm:text-sm font-semibold shadow-lg cursor-pointer transition`}
                  >
                    {scene.cta} <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </Tilt3DCard>
          </section>
        ))}
      </main>
    </div>
  );
}
