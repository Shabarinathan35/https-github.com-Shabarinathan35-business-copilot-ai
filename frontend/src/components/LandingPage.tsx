"use client";

import {
  ArrowRight,
  BarChart3,
  CheckCircle2,
  Cpu,
  Layers,
  MessageSquareText,
  Receipt,
  Sparkles,
  Upload,
} from "lucide-react";
import { Neural3DCanvas, Tilt3DCard } from "@/components/Scene3D";
import { ThemeSwitcher, useBrandTheme } from "@/lib/theme";

interface LandingPageProps {
  onGetStarted: (mode: "register" | "login") => void;
}

export function LandingPage({ onGetStarted }: LandingPageProps) {
  const { brandTheme } = useBrandTheme();

  function scrollTo(id: string) {
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
  }

  return (
    <div className={`min-h-screen ${brandTheme.heroBg} text-white relative overflow-x-hidden transition-colors duration-500`}>
      <Neural3DCanvas className="fixed inset-0 w-full h-full opacity-70 pointer-events-none" />

      <div
        aria-hidden="true"
        className={`pointer-events-none fixed -top-28 -left-24 h-96 w-96 rounded-full ${brandTheme.glowClass} blur-3xl animate-pulse-glow`}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed bottom-0 right-0 h-96 w-96 rounded-full bg-amber-500/15 blur-3xl animate-pulse-glow"
      />

      {/* Sticky Top Navigation */}
      <header className="sticky top-0 z-30 backdrop-blur-xl bg-black/35 border-b border-white/10">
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
              Automapping
            </button>
            <button type="button" onClick={() => scrollTo("invoice-reader")} className="hover:text-white cursor-pointer">
              Invoice Reader
            </button>
            <button type="button" onClick={() => scrollTo("business-copilot")} className="hover:text-white cursor-pointer">
              Business Copilot
            </button>
            <button type="button" onClick={() => scrollTo("operations-3d")} className="hover:text-white cursor-pointer">
              3D Dashboard
            </button>
          </nav>

          <div className="flex items-center gap-2.5">
            <ThemeSwitcher dark />
            <button
              type="button"
              onClick={() => onGetStarted("login")}
              className="px-3.5 py-2 rounded-xl border border-white/15 bg-white/5 hover:bg-white/15 text-xs font-semibold transition cursor-pointer"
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

      <main className="relative z-10 max-w-7xl mx-auto px-6 pb-24 space-y-28">
        {/* 1. HERO SECTION */}
        <section className="pt-14 sm:pt-20 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-6 space-y-6">
            <div className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border backdrop-blur-md text-xs font-semibold ${brandTheme.badgeBg}`}>
              <Sparkles className="h-3.5 w-3.5" /> All-in-One AI Operations Platform
            </div>

            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight leading-[1.08]">
              Run Your Entire Business{" "}
              <span className={`bg-gradient-to-r ${brandTheme.accentText} bg-clip-text text-transparent`}>
                in Interactive 3D
              </span>
            </h1>

            <p className="text-sm sm:text-base text-slate-300 max-w-xl leading-relaxed">
              From automated B2B/B2C item mapping and AI invoice MRP &amp; GST verification to plain-English business
              insights — everything your organization needs in one unified workspace.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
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

            {/* Quick Section Pills */}
            <div className="flex flex-wrap gap-2 pt-3">
              {[
                { id: "operations-3d", label: "3D Operations Dashboard", icon: BarChart3 },
                { id: "automapping", label: "AI Item Automapping", icon: Layers },
                { id: "invoice-reader", label: "Invoice AI (MRP & GST)", icon: Receipt },
                { id: "business-copilot", label: "Business Copilot", icon: MessageSquareText },
              ].map((pill) => {
                const Icon = pill.icon;
                return (
                  <button
                    key={pill.id}
                    type="button"
                    onClick={() => scrollTo(pill.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/15 border border-white/10 text-xs text-slate-200 cursor-pointer transition"
                  >
                    <Icon className="h-3.5 w-3.5 text-amber-300" /> {pill.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Isometric 3D Connected Pipeline */}
          <div className="lg:col-span-6">
            <Tilt3DCard intensity={10}>
              <div className={`animate-float-3d rounded-3xl border ${brandTheme.cardBorder} bg-black/50 backdrop-blur-2xl p-6 shadow-2xl space-y-4`}>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <img src="/logo.png" alt="Logo" className="h-8 w-8 rounded-lg" />
                    <div>
                      <p className="text-xs font-bold text-white">Live AI Pipeline</p>
                      <p className="text-[11px] text-slate-400">Connected 3D Modules</p>
                    </div>
                  </div>
                  <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/30 text-emerald-300 text-[11px] font-semibold">
                    All Systems Ready
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="rounded-2xl bg-white/5 border border-white/10 p-4 space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-purple-300">AI Item Automapping</span>
                      <span className="font-mono text-amber-300">96%</span>
                    </div>
                    <p className="text-[11px] text-slate-300">B2B / B2C SKUs → Master Catalog</p>
                  </div>

                  <div className="rounded-2xl bg-white/5 border border-white/10 p-4 space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-amber-300">Invoice Reader AI</span>
                      <span className="font-mono text-emerald-300">100%</span>
                    </div>
                    <p className="text-[11px] text-slate-300">PDF / JPG / Excel → MRP &amp; GST Checked</p>
                  </div>

                  <div className="rounded-2xl bg-white/5 border border-white/10 p-4 space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-cyan-300">Business Copilot</span>
                      <span className="font-mono text-purple-300">Instant</span>
                    </div>
                    <p className="text-[11px] text-slate-300">&ldquo;West store leads with $1,380 revenue&rdquo;</p>
                  </div>

                  <div className="rounded-2xl bg-white/5 border border-white/10 p-4 space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-emerald-300">3D Dashboard</span>
                      <span className="font-mono text-slate-300">Live</span>
                    </div>
                    <p className="text-[11px] text-slate-300">Store revenue, reorder &amp; pending alerts</p>
                  </div>
                </div>
              </div>
            </Tilt3DCard>
          </div>
        </section>

        {/* 2. FEATURE SECTION: AI ITEM AUTOMAPPING */}
        <section id="automapping" className="scroll-mt-24 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-6 space-y-5">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-purple-300">
              <Layers className="h-4 w-4" /> 01 • AI Item Automapping
            </span>
            <h2 className="text-3xl sm:text-4xl font-bold leading-tight">
              Map Any New Organization&apos;s B2B or B2C Items Automatically
            </h2>
            <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
              When a new supplier, distributor, or retail organization joins, their product names and SKUs rarely match
              yours. Upload their CSV or Excel sheet — our hybrid AI + similarity engine maps every item to your
              existing Master Catalog with confidence scores.
            </p>
            <ul className="space-y-2.5 text-xs sm:text-sm text-slate-200">
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-amber-300 shrink-0" /> Supports B2B, B2C, Wholesale &amp; Marketplace catalogs
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-amber-300 shrink-0" /> Handles supplier abbreviations (e.g. WL Mouse → Wireless Optical Mouse)
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-amber-300 shrink-0" /> One-click Approve, Reassign, or Promote to a new Master Item
              </li>
            </ul>
          </div>

          <div className="lg:col-span-6">
            <Tilt3DCard intensity={8}>
              <div className={`rounded-3xl border ${brandTheme.cardBorder} bg-white/5 backdrop-blur-xl p-6 space-y-4`}>
                <div className="flex justify-between text-xs text-slate-400">
                  <span>B2B Supplier Upload</span>
                  <span className="text-emerald-300 font-semibold">Auto-Mapped</span>
                </div>
                {[
                  { src: "SUP-WL-MS-10 • WL Optical Mouse Bulk", dst: "MST-001 • Wireless Optical Mouse", pct: 96 },
                  { src: "SUP-ERGO-CHR • Ergo Mesh Office Chair", dst: "MST-010 • Ergonomic Mesh Office Chair", pct: 98 },
                  { src: "SUP-USBC-DNG • USB-C Multiport Dongle", dst: "MST-003 • USB-C Multiport Hub", pct: 84 },
                ].map((row) => (
                  <div key={row.src} className="rounded-xl bg-black/40 border border-white/10 p-3.5 space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-200 font-medium">{row.src}</span>
                      <span className="font-mono text-amber-300 font-semibold">{row.pct}%</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                      <div className="h-full rounded-full bg-gradient-to-r from-purple-500 to-amber-400" style={{ width: `${row.pct}%` }} />
                    </div>
                    <p className="text-[11px] font-mono text-purple-200">→ {row.dst}</p>
                  </div>
                ))}
              </div>
            </Tilt3DCard>
          </div>
        </section>

        {/* 3. FEATURE SECTION: INVOICE READER (MRP & GST) */}
        <section id="invoice-reader" className="scroll-mt-24 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-6 order-2 lg:order-1">
            <Tilt3DCard intensity={8}>
              <div className={`rounded-3xl border ${brandTheme.cardBorder} bg-white/5 backdrop-blur-xl p-6 space-y-4`}>
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-amber-300">Purchase Invoice • INV-2026-101</span>
                  <span className="px-2.5 py-0.5 rounded-full bg-rose-500/20 text-rose-300 font-semibold">1 MRP Alert</span>
                </div>
                <div className="rounded-xl bg-black/40 border border-white/10 p-4 space-y-2.5 text-xs">
                  <div className="flex justify-between">
                    <span className="text-slate-200">Wireless Optical Mouse (Qty 4)</span>
                    <span className="text-emerald-300 font-semibold">MRP OK • 18% GST OK</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-200">USB-C Multiport Hub (Qty 1)</span>
                    <span className="text-rose-300 font-semibold">Unit Price 1,150 &gt; MRP 999</span>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2 text-[11px]">
                  {["invoice_number", "gstin", "po_number", "hsn_code", "mrp", "gst_percent"].map((tag) => (
                    <span key={tag} className="px-2.5 py-1 rounded-full bg-white/10 font-mono text-slate-200">
                      {tag}
                    </span>
                  ))}
                </div>
              </div>
            </Tilt3DCard>
          </div>

          <div className="lg:col-span-6 order-1 lg:order-2 space-y-5">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-300">
              <Receipt className="h-4 w-4" /> 02 • Invoice Reader AI
            </span>
            <h2 className="text-3xl sm:text-4xl font-bold leading-tight">
              Upload Any Sales or Purchase Invoice — Zero Manual Typing
            </h2>
            <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
              Drop in PDFs, JPG/PNG photos, CSVs, or Excel invoices. Our Invoice Reader automatically extracts line
              items, checks MRP against unit price, verifies GST calculations, and captures custom fields your
              organization defines.
            </p>
            <ul className="space-y-2.5 text-xs sm:text-sm text-slate-200">
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-purple-300 shrink-0" /> Supports PDF, JPG, PNG, CSV &amp; Excel for Sales and Purchase bills
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-purple-300 shrink-0" /> Automatic MRP overcharge &amp; GST tax mismatch alerts
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-purple-300 shrink-0" /> Configure what your organization needs to track &amp; store in DB
              </li>
            </ul>
          </div>
        </section>

        {/* 4. FEATURE SECTION: BUSINESS COPILOT & ASSISTANT */}
        <section id="business-copilot" className="scroll-mt-24 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-6 space-y-5">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-cyan-300">
              <MessageSquareText className="h-4 w-4" /> 03 • Business Copilot &amp; Assistant
            </span>
            <h2 className="text-3xl sm:text-4xl font-bold leading-tight">
              Ask Plain-English Questions, Get Answers From Your Business Data
            </h2>
            <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
              No technical jargon or spreadsheets to filter manually. Ask your Business Copilot about store revenue,
              low-stock products, pending orders, or top-selling SKUs — it reads directly from your organization&apos;s
              uploaded records.
            </p>
            <ul className="space-y-2.5 text-xs sm:text-sm text-slate-200">
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-amber-300 shrink-0" /> Instant answers grounded strictly in your organization&apos;s data
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-amber-300 shrink-0" /> Built-in question history &amp; one-click suggested prompts
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-amber-300 shrink-0" /> Strictly isolated per organization — zero cross-tenant exposure
              </li>
            </ul>
          </div>

          <div className="lg:col-span-6">
            <Tilt3DCard intensity={8}>
              <div className={`rounded-3xl border ${brandTheme.cardBorder} bg-white/5 backdrop-blur-xl p-6 space-y-4`}>
                <div className="rounded-xl bg-black/40 border border-white/10 p-4 space-y-2">
                  <p className="text-[11px] text-slate-400">You asked</p>
                  <p className="text-sm font-semibold text-white">&ldquo;Which stores generated the highest revenue?&rdquo;</p>
                </div>
                <div className="rounded-xl bg-purple-500/15 border border-purple-400/30 p-4 space-y-2">
                  <p className="text-[11px] text-amber-300 font-semibold">Business Copilot Answer</p>
                  <p className="text-xs sm:text-sm text-slate-100 leading-relaxed">
                    West Store leads with <strong>$1,380</strong>, followed by North Store (<strong>$1,081</strong>),
                    East Store (<strong>$935</strong>), and South Store (<strong>$830</strong>) across 28 active orders.
                  </p>
                </div>
              </div>
            </Tilt3DCard>
          </div>
        </section>

        {/* 5. FEATURE SECTION: 3D OPERATIONS DASHBOARD & SMART UPLOAD */}
        <section id="operations-3d" className="scroll-mt-24 rounded-3xl border border-white/15 bg-white/5 backdrop-blur-xl p-8 sm:p-12 space-y-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-7 space-y-4">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-emerald-300">
                <Cpu className="h-4 w-4" /> 04 • 3D Operations Dashboard &amp; Smart Upload
              </span>
              <h2 className="text-3xl font-bold">Real-Time KPIs, Trends &amp; One-Click Spreadsheet Ingestion</h2>
              <p className="text-sm text-slate-300 leading-relaxed">
                Track total revenue, store-by-store performance, inventory reorder thresholds, and delayed orders in an
                interactive 3D dashboard — powered by instant CSV &amp; Excel uploads with downloadable templates.
              </p>
            </div>
            <div className="lg:col-span-5 flex flex-wrap lg:justify-end gap-3">
              <button
                type="button"
                onClick={() => onGetStarted("register")}
                className={`inline-flex items-center gap-2 px-6 py-3.5 rounded-2xl ${brandTheme.gradientBtn} hover:brightness-110 text-white text-sm font-semibold shadow-xl cursor-pointer`}
              >
                <Upload className="h-4 w-4" /> Create Free Workspace
              </button>
              <button
                type="button"
                onClick={() => onGetStarted("login")}
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-2xl border border-white/20 bg-white/5 hover:bg-white/15 text-sm font-semibold cursor-pointer"
              >
                Sign In
              </button>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
