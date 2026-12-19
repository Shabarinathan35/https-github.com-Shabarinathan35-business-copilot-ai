"use client";

import { useState } from "react";
import {
  ArrowRight,
  BarChart3,
  CheckCircle2,
  Cpu,
  Layers,
  MessageSquareText,
  Play,
  Receipt,
  Sparkles,
  Upload,
  Wand2,
} from "lucide-react";
import { Neural3DCanvas, Tilt3DCard } from "@/components/Scene3D";
import { ThemeSwitcher, useBrandTheme } from "@/lib/theme";

interface LandingPageProps {
  onGetStarted: (mode: "register" | "login") => void;
}

const AUTOMAP_DEMOS = [
  {
    src: "SUP-WL-MS-10 • WL Optical Mouse (Box/10)",
    dst: "MST-001 • Wireless Optical Mouse",
    conf: "98% Match",
    status: "Auto-Mapped",
  },
  {
    src: "RET-ANC-HP • ANC Wireless Headphones",
    dst: "MST-007 • Noise-Cancelling Headphones",
    conf: "96% Match",
    status: "Auto-Mapped",
  },
  {
    src: "SUP-ERGO-CHR • Ergo Mesh Office Chair",
    dst: "MST-010 • Ergonomic Mesh Office Chair",
    conf: "99% Match",
    status: "Verified",
  },
];

const INVOICE_DEMOS = {
  purchase: {
    title: "Purchase Invoice • INV-2026-101 (PDF / Excel)",
    items: [
      { name: "Wireless Optical Mouse (Qty 4)", check: "MRP 599 ≥ Rate 499 • 18% GST OK", ok: true },
      { name: "USB-C Multiport Hub (Qty 1)", check: "MRP Alert: Rate 1,150 > MRP 999", ok: false },
    ],
  },
  sales: {
    title: "Sales Invoice • SAL-2026-408 (JPG / CSV)",
    items: [
      { name: "27-inch 4K IPS Monitor (Qty 2)", check: "MRP 24,999 ≥ Rate 22,500 • 18% GST OK", ok: true },
      { name: "Mechanical Keyboard (Qty 5)", check: "MRP 2,499 ≥ Rate 2,150 • 18% GST OK", ok: true },
    ],
  },
};

const COPILOT_DEMOS = [
  {
    q: "Which stores generated the highest revenue?",
    a: "West Store leads with $1,380, followed by North Store ($1,081), East Store ($935), and South Store ($830) across 28 active orders.",
  },
  {
    q: "Which products need immediate reordering?",
    a: "7 SKUs are at or below reorder threshold, including Wireless Mouse (stock 4 / reorder 10) and 27-inch Monitor (stock 3 / reorder 6).",
  },
  {
    q: "Any pending or delayed orders today?",
    a: "6 orders need attention: 3 pending (ORD-1004, ORD-1013, ORD-1023) and 3 delayed (ORD-1007, ORD-1017, ORD-1027).",
  },
];

export function LandingPage({ onGetStarted }: LandingPageProps) {
  const { brandTheme } = useBrandTheme();
  const [mapIdx, setMapIdx] = useState(0);
  const [mappingAnim, setMappingAnim] = useState(false);

  const [invKind, setInvKind] = useState<"purchase" | "sales">("purchase");
  const [invScanning, setInvScanning] = useState(false);

  const [copilotIdx, setCopilotIdx] = useState(0);
  const [copilotThinking, setCopilotThinking] = useState(false);

  function scrollTo(id: string) {
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
  }

  function triggerAutomapDemo() {
    setMappingAnim(true);
    setTimeout(() => {
      setMapIdx((i) => (i + 1) % AUTOMAP_DEMOS.length);
      setMappingAnim(false);
    }, 550);
  }

  function triggerInvoiceScan(kind: "purchase" | "sales") {
    setInvScanning(true);
    setInvKind(kind);
    setTimeout(() => setInvScanning(false), 550);
  }

  function triggerCopilotDemo(idx: number) {
    setCopilotThinking(true);
    setCopilotIdx(idx);
    setTimeout(() => setCopilotThinking(false), 450);
  }

  const activeMap = AUTOMAP_DEMOS[mapIdx];
  const activeInv = INVOICE_DEMOS[invKind];
  const activeCopilot = COPILOT_DEMOS[copilotIdx];

  return (
    <div className={`min-h-screen ${brandTheme.heroBg} text-white relative overflow-x-hidden transition-colors duration-500`}>
      <Neural3DCanvas className="fixed inset-0 w-full h-full opacity-65 pointer-events-none" />

      <div
        aria-hidden="true"
        className={`pointer-events-none fixed -top-28 -left-24 h-96 w-96 rounded-full ${brandTheme.glowClass} blur-3xl animate-pulse-glow`}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed bottom-0 right-0 h-96 w-96 rounded-full bg-amber-500/15 blur-3xl animate-pulse-glow"
      />

      {/* Sticky Top Navigation */}
      <header className="sticky top-0 z-30 backdrop-blur-xl bg-black/40 border-b border-white/10">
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
            <button type="button" onClick={() => scrollTo("operations-3d")} className="hover:text-white cursor-pointer">
              3D Workspace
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
        {/* HERO SECTION */}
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

            <div className="flex flex-wrap gap-2 pt-2">
              {[
                { id: "automapping", label: "01 AI Item Automapping", icon: Layers },
                { id: "invoice-reader", label: "02 Invoice Reader AI", icon: Receipt },
                { id: "business-copilot", label: "03 Business Copilot", icon: MessageSquareText },
                { id: "operations-3d", label: "3D Dashboard", icon: BarChart3 },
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

          <div className="lg:col-span-6">
            <Tilt3DCard intensity={10}>
              <div className={`animate-float-3d rounded-3xl border ${brandTheme.cardBorder} bg-black/50 backdrop-blur-2xl p-6 shadow-2xl space-y-4`}>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <img src="/logo.png" alt="Logo" className="h-8 w-8 rounded-lg" />
                    <div>
                      <p className="text-xs font-bold text-white">Live AI Pipeline</p>
                      <p className="text-[11px] text-slate-400">Scroll down to interact with each 3D engine</p>
                    </div>
                  </div>
                  <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/30 text-emerald-300 text-[11px] font-semibold">
                    Interactive
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                  <button type="button" onClick={() => scrollTo("automapping")} className="text-left rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 p-3 cursor-pointer transition">
                    <p className="font-semibold text-purple-300">01 Automapping</p>
                    <p className="text-[11px] text-slate-400 mt-1">B2B &amp; B2C SKUs → Master</p>
                  </button>
                  <button type="button" onClick={() => scrollTo("invoice-reader")} className="text-left rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 p-3 cursor-pointer transition">
                    <p className="font-semibold text-amber-300">02 Invoice AI</p>
                    <p className="text-[11px] text-slate-400 mt-1">PDF/JPG MRP &amp; GST</p>
                  </button>
                  <button type="button" onClick={() => scrollTo("business-copilot")} className="text-left rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 p-3 cursor-pointer transition">
                    <p className="font-semibold text-cyan-300">03 Copilot</p>
                    <p className="text-[11px] text-slate-400 mt-1">Plain-English Q&amp;A</p>
                  </button>
                </div>
              </div>
            </Tilt3DCard>
          </div>
        </section>

        {/* SECTION 01: AI ITEM AUTOMAPPING */}
        <section id="automapping" className="scroll-mt-24 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-5 space-y-5">
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/5 border border-white/15 text-xs font-bold uppercase tracking-wider text-purple-300">
              <Layers className="h-3.5 w-3.5" /> 01 • AI Item Automapping
            </span>
            <h2 className="text-3xl sm:text-4xl font-bold leading-tight">
              AI Item Automapping{" "}
              <span className={`block bg-gradient-to-r ${brandTheme.accentText} bg-clip-text text-transparent`}>
                Universal 3D Engine
              </span>
            </h2>
            <p className="text-sm text-slate-300 leading-relaxed">
              Automatically align messy supplier SKUs, B2B/B2C catalogs, and codes directly into your unified Master
              Catalog with real-time confidence scoring.
            </p>

            {/* Interactive Automap Action Box */}
            <div className="rounded-2xl bg-black/45 border border-white/15 p-4 space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-400">Live Action Preview</span>
                <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 font-mono">
                  {activeMap.conf} • {activeMap.status}
                </span>
              </div>
              <div className={`space-y-1.5 transition-opacity ${mappingAnim ? "opacity-40" : "opacity-100"}`}>
                <p className="text-xs font-mono text-slate-300">{activeMap.src}</p>
                <p className="text-xs font-mono text-amber-300">→ {activeMap.dst}</p>
              </div>
              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  type="button"
                  onClick={triggerAutomapDemo}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-semibold cursor-pointer transition"
                >
                  <Wand2 className={`h-3.5 w-3.5 text-amber-300 ${mappingAnim ? "animate-spin" : ""}`} />
                  Simulate Item Mapping
                </button>
                <button
                  type="button"
                  onClick={() => onGetStarted("register")}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl ${brandTheme.gradientBtn} text-xs font-semibold cursor-pointer`}
                >
                  Try Live <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7">
            <Tilt3DCard intensity={9}>
              <div className={`relative rounded-3xl overflow-hidden border ${brandTheme.cardBorder} shadow-2xl bg-black`}>
                <img
                  src="/sections/automap-3d.jpg"
                  alt="AI Item Automapping Universal 3D Engine"
                  className="w-full h-auto object-cover"
                />
                {mappingAnim && (
                  <div className="absolute inset-0 bg-gradient-to-r from-transparent via-purple-400/25 to-transparent animate-beam pointer-events-none" />
                )}
              </div>
            </Tilt3DCard>
          </div>
        </section>

        {/* SECTION 02: INVOICE READER AI */}
        <section id="invoice-reader" className="scroll-mt-24 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7 order-2 lg:order-1">
            <Tilt3DCard intensity={9}>
              <div className={`relative rounded-3xl overflow-hidden border ${brandTheme.cardBorder} shadow-2xl bg-black`}>
                <img
                  src="/sections/invoice-3d.jpg"
                  alt="Invoice Reader AI Automated 3D Processing"
                  className="w-full h-auto object-cover"
                />
                {invScanning && (
                  <div className="absolute inset-0 bg-gradient-to-r from-transparent via-amber-400/25 to-transparent animate-beam pointer-events-none" />
                )}
              </div>
            </Tilt3DCard>
          </div>

          <div className="lg:col-span-5 order-1 lg:order-2 space-y-5">
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/5 border border-white/15 text-xs font-bold uppercase tracking-wider text-amber-300">
              <Receipt className="h-3.5 w-3.5" /> 02 • Invoice Reader AI
            </span>
            <h2 className="text-3xl sm:text-4xl font-bold leading-tight">
              Invoice Reader AI{" "}
              <span className={`block bg-gradient-to-r ${brandTheme.accentText} bg-clip-text text-transparent`}>
                Automated 3D Processing
              </span>
            </h2>
            <p className="text-sm text-slate-300 leading-relaxed">
              Instantly extract, audit, and store any sales or purchase invoice (PDF, JPG, CSV, Excel) with MRP &amp;
              GST verification and custom organization fields.
            </p>

            {/* Interactive Invoice Action Box */}
            <div className="rounded-2xl bg-black/45 border border-white/15 p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="inline-flex rounded-lg bg-white/5 p-0.5 border border-white/10">
                  {(["purchase", "sales"] as const).map((k) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => triggerInvoiceScan(k)}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-semibold capitalize cursor-pointer ${
                        invKind === k ? "bg-white/20 text-white" : "text-slate-400"
                      }`}
                    >
                      {k}
                    </button>
                  ))}
                </div>
                <span className="text-[11px] text-amber-300 font-mono">{activeInv.title}</span>
              </div>

              <div className={`space-y-1.5 text-xs transition-opacity ${invScanning ? "opacity-40" : "opacity-100"}`}>
                {activeInv.items.map((it) => (
                  <div key={it.name} className="flex items-center justify-between gap-2 rounded-lg bg-white/5 px-3 py-1.5">
                    <span className="text-slate-200 truncate">{it.name}</span>
                    <span className={`font-mono text-[11px] shrink-0 ${it.ok ? "text-emerald-300" : "text-rose-300"}`}>
                      {it.check}
                    </span>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => triggerInvoiceScan(invKind === "purchase" ? "sales" : "purchase")}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-semibold cursor-pointer transition"
                >
                  <Play className="h-3.5 w-3.5 text-amber-300" /> Scan {invKind === "purchase" ? "Sales" : "Purchase"} Invoice
                </button>
                <button
                  type="button"
                  onClick={() => onGetStarted("register")}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl ${brandTheme.gradientBtn} text-xs font-semibold cursor-pointer`}
                >
                  Upload Invoice <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 03: BUSINESS COPILOT & ASSISTANT */}
        <section id="business-copilot" className="scroll-mt-24 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-5 space-y-5">
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/5 border border-white/15 text-xs font-bold uppercase tracking-wider text-cyan-300">
              <MessageSquareText className="h-3.5 w-3.5" /> 03 • Business Copilot &amp; Assistant
            </span>
            <h2 className="text-3xl sm:text-4xl font-bold leading-tight">
              Business Copilot AI{" "}
              <span className={`block bg-gradient-to-r ${brandTheme.accentText} bg-clip-text text-transparent`}>
                Interactive 3D Assistant
              </span>
            </h2>
            <p className="text-sm text-slate-300 leading-relaxed">
              Ask plain-English questions and get instant, grounded answers directly from your organization&apos;s
              sales, inventory, and supplier records.
            </p>

            {/* Interactive Business Copilot Action Box */}
            <div className="rounded-2xl bg-black/45 border border-white/15 p-4 space-y-3">
              <div className="flex flex-wrap gap-1.5">
                {COPILOT_DEMOS.map((item, idx) => (
                  <button
                    key={item.q}
                    type="button"
                    onClick={() => triggerCopilotDemo(idx)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-medium cursor-pointer transition border ${
                      copilotIdx === idx
                        ? "bg-purple-500/25 border-purple-400/50 text-white"
                        : "bg-white/5 border-white/10 text-slate-300 hover:bg-white/10"
                    }`}
                  >
                    {item.q}
                  </button>
                ))}
              </div>
              <div className={`rounded-xl bg-white/5 border border-white/10 p-3 text-xs transition-opacity ${copilotThinking ? "opacity-40" : "opacity-100"}`}>
                <p className="text-amber-300 font-semibold mb-1">Business Copilot Answer</p>
                <p className="text-slate-200 leading-relaxed">{activeCopilot.a}</p>
              </div>
              <button
                type="button"
                onClick={() => onGetStarted("register")}
                className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl ${brandTheme.gradientBtn} text-xs font-semibold cursor-pointer`}
              >
                Ask Your Business Data <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <div className="lg:col-span-7">
            <Tilt3DCard intensity={9}>
              <div className={`relative rounded-3xl overflow-hidden border ${brandTheme.cardBorder} shadow-2xl bg-black`}>
                <img
                  src="/sections/copilot-3d.jpg"
                  alt="Business Copilot AI Interactive 3D Assistant"
                  className="w-full h-auto object-cover"
                />
                {copilotThinking && (
                  <div className="absolute inset-0 bg-gradient-to-r from-transparent via-cyan-400/25 to-transparent animate-beam pointer-events-none" />
                )}
              </div>
            </Tilt3DCard>
          </div>
        </section>

        {/* SECTION 04: 3D OPERATIONS DASHBOARD & LAUNCH CTA */}
        <section id="operations-3d" className="scroll-mt-24 rounded-3xl border border-white/15 bg-white/5 backdrop-blur-xl p-8 sm:p-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-7 space-y-4">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-emerald-300">
                <Cpu className="h-4 w-4" /> 04 • 3D Operations Dashboard &amp; Smart Upload
              </span>
              <h2 className="text-3xl font-bold">Real-Time KPIs, Trends &amp; One-Click Spreadsheet Ingestion</h2>
              <p className="text-sm text-slate-300 leading-relaxed">
                Track store revenue, inventory reorder thresholds, and delayed orders in an interactive 3D dashboard —
                powered by instant CSV &amp; Excel uploads with downloadable templates.
              </p>
              <div className="flex flex-wrap gap-4 text-xs text-slate-300 pt-1">
                <span className="inline-flex items-center gap-1.5"><CheckCircle2 className="h-4 w-4 text-emerald-300" /> Multi-tenant isolation</span>
                <span className="inline-flex items-center gap-1.5"><CheckCircle2 className="h-4 w-4 text-emerald-300" /> Two-color live themes</span>
                <span className="inline-flex items-center gap-1.5"><CheckCircle2 className="h-4 w-4 text-emerald-300" /> Zero-typing Invoice AI</span>
              </div>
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
