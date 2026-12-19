"use client";

import {
  ArrowRight,
  BarChart3,
  Cpu,
  Layers,
  Receipt,
  ShieldCheck,
  Sparkles,
  Upload,
} from "lucide-react";
import { Neural3DCanvas, Tilt3DCard } from "@/components/Scene3D";
import { ThemeSwitcher, useBrandTheme } from "@/lib/theme";

interface LandingPageProps {
  onGetStarted: (mode: "register" | "login") => void;
}

const SERVICES = [
  {
    icon: BarChart3,
    badge: "Real-Time Analytics",
    title: "3D Operations Dashboard",
    desc: "Track store revenue, daily trends, reorder alerts, and pending or delayed orders in an interactive 3D workspace.",
  },
  {
    icon: Layers,
    badge: "B2B • B2C • Wholesale",
    title: "AI Item Automapping",
    desc: "Onboard any new organization and automatically map messy supplier SKUs against your canonical Master Catalog.",
  },
  {
    icon: Receipt,
    badge: "PDF • JPG • CSV • Excel",
    title: "Invoice AI (MRP & GST)",
    desc: "Upload sales or purchase invoices, verify MRP and GST math automatically, and store custom organization fields.",
  },
  {
    icon: Sparkles,
    badge: "Plain-English Answers",
    title: "Business Copilot",
    desc: "Ask natural questions about sales, inventory, and orders — answered directly from your uploaded business data.",
  },
  {
    icon: Upload,
    badge: "Instant Ingestion",
    title: "Smart Data Upload",
    desc: "Import orders and product sheets in seconds with built-in templates, automatic deduplication, and validation.",
  },
  {
    icon: ShieldCheck,
    badge: "Multi-Tenant Isolation",
    title: "Private Org Workspaces",
    desc: "Every organization gets an isolated workspace with role-based access and zero cross-company data leakage.",
  },
];

export function LandingPage({ onGetStarted }: LandingPageProps) {
  const { brandTheme } = useBrandTheme();

  return (
    <div className={`min-h-screen ${brandTheme.heroBg} text-white relative overflow-hidden transition-colors duration-500`}>
      <Neural3DCanvas className="absolute inset-0 w-full h-full opacity-80" />

      <div
        aria-hidden="true"
        className={`pointer-events-none absolute -top-28 -left-24 h-96 w-96 rounded-full ${brandTheme.glowClass} blur-3xl animate-pulse-glow`}
      />
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute bottom-10 right-0 h-96 w-96 rounded-full ${brandTheme.glowClass} blur-3xl animate-pulse-glow`}
      />

      {/* Top Navigation */}
      <header className="relative z-10 max-w-7xl mx-auto px-6 py-5 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <img
            src="/logo.png"
            alt="Business Copilot AI Logo"
            className="h-10 w-10 rounded-xl object-cover shadow-lg ring-1 ring-white/20"
          />
          <div>
            <span className="font-bold tracking-tight text-base sm:text-lg block leading-none">
              Business Copilot AI
            </span>
            <span className="text-[11px] text-slate-400">3D Operations &amp; Automation Suite</span>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <ThemeSwitcher dark />
          <button
            type="button"
            onClick={() => onGetStarted("login")}
            className="px-4 py-2 rounded-xl border border-white/20 bg-white/5 hover:bg-white/15 text-xs sm:text-sm font-semibold transition cursor-pointer"
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => onGetStarted("register")}
            className={`px-4 py-2 rounded-xl ${brandTheme.gradientBtn} hover:brightness-110 text-white text-xs sm:text-sm font-semibold shadow-lg transition cursor-pointer`}
          >
            Get Started
          </button>
        </div>
      </header>

      {/* Hero Section */}
      <main className="relative z-10 max-w-7xl mx-auto px-6 pt-10 pb-20 space-y-16">
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-7 space-y-6">
            <div className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border backdrop-blur-md text-xs font-semibold ${brandTheme.badgeBg}`}>
              <Cpu className="h-3.5 w-3.5" /> All-in-One AI Operations Platform
            </div>

            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight leading-[1.08]">
              Run Your Entire Business in{" "}
              <span className={`bg-gradient-to-r ${brandTheme.accentText} bg-clip-text text-transparent`}>
                Interactive 3D
              </span>
            </h1>

            <p className="text-sm sm:text-base text-slate-300 max-w-xl leading-relaxed">
              From automated B2B/B2C item mapping and AI invoice MRP &amp; GST verification to plain-English business
              insights — everything your organization needs in one unified workspace.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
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
          </div>

          {/* 3D Floating Hero Showcase Card */}
          <div className="lg:col-span-5">
            <Tilt3DCard intensity={12}>
              <div className="animate-float-3d rounded-3xl border border-white/20 bg-slate-900/75 backdrop-blur-2xl p-6 shadow-[0_30px_80px_-20px_rgba(0,0,0,0.65)] space-y-5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <img src="/logo.png" alt="Logo" className="h-8 w-8 rounded-lg" />
                    <div>
                      <p className="text-xs font-bold text-white">Live AI Pipeline</p>
                      <p className="text-[11px] text-slate-400">Automap • Invoice • Copilot</p>
                    </div>
                  </div>
                  <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/30 text-emerald-300 text-[11px] font-semibold">
                    Active
                  </span>
                </div>

                <div className="space-y-3">
                  <div className="rounded-xl bg-white/5 border border-white/10 p-3.5">
                    <div className="flex justify-between text-xs">
                      <span className="text-slate-300 font-medium">B2B Item Automapping</span>
                      <span className="text-cyan-300 font-mono font-semibold">96% match</span>
                    </div>
                    <p className="text-[11px] text-slate-400 mt-1">
                      WL Optical Mouse → MST-001 • Wireless Optical Mouse
                    </p>
                  </div>

                  <div className="rounded-xl bg-white/5 border border-white/10 p-3.5">
                    <div className="flex justify-between text-xs">
                      <span className="text-slate-300 font-medium">Invoice MRP &amp; GST Audit</span>
                      <span className="text-emerald-300 font-mono font-semibold">Verified</span>
                    </div>
                    <p className="text-[11px] text-slate-400 mt-1">
                      PDF / JPG / Excel parsed • MRP &amp; 18% GST validated
                    </p>
                  </div>

                  <div className="rounded-xl bg-white/5 border border-white/10 p-3.5">
                    <div className="flex justify-between text-xs">
                      <span className="text-slate-300 font-medium">Business Copilot Answer</span>
                      <span className="text-amber-300 font-mono font-semibold">Instant</span>
                    </div>
                    <p className="text-[11px] text-slate-400 mt-1">
                      &ldquo;West store leads with $1,380 revenue across 7 orders.&rdquo;
                    </p>
                  </div>
                </div>
              </div>
            </Tilt3DCard>
          </div>
        </section>

        {/* 3D Services Grid */}
        <section className="space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-slate-400">Platform Services</p>
              <h2 className="text-2xl sm:text-3xl font-bold mt-1">Everything Your Organization Needs</h2>
            </div>
            <p className="text-xs sm:text-sm text-slate-400 max-w-md">
              Built for modern B2B &amp; B2C teams — switch themes anytime with the selector in the top bar.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {SERVICES.map((svc) => {
              const Icon = svc.icon;
              return (
                <Tilt3DCard key={svc.title} intensity={9}>
                  <div className="h-full rounded-2xl border border-white/15 bg-white/5 backdrop-blur-xl p-6 hover:bg-white/10 transition flex flex-col justify-between space-y-4">
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="h-10 w-10 rounded-xl bg-white/10 border border-white/15 flex items-center justify-center text-cyan-300">
                          <Icon className="h-5 w-5" />
                        </span>
                        <span className="text-[10px] font-semibold uppercase tracking-wider px-2.5 py-1 rounded-full bg-white/10 text-slate-200">
                          {svc.badge}
                        </span>
                      </div>
                      <h3 className="text-lg font-bold text-white">{svc.title}</h3>
                      <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">{svc.desc}</p>
                    </div>

                    <button
                      type="button"
                      onClick={() => onGetStarted("register")}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-cyan-300 hover:text-white cursor-pointer pt-2"
                    >
                      Try {svc.title} <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </Tilt3DCard>
              );
            })}
          </div>
        </section>
      </main>
    </div>
  );
}
