"use client";

import { useEffect, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Cpu,
  Layers,
  Lock,
  Mail,
  Receipt,
  Sparkles,
} from "lucide-react";
import { api } from "@/lib/api";
import { Neural3DCanvas, Tilt3DCard } from "@/components/Scene3D";
import { ThemeSwitcher, useBrandTheme } from "@/lib/theme";

interface AuthCardProps {
  initialMode?: "login" | "register";
  onBack?: () => void;
  onSuccess: (token: string, email: string) => void;
}

const LIVE_PIPELINES = [
  {
    badge: "B2B → Master Catalog",
    source: "WL Optical Mouse (Box/10)",
    target: "MST-001 • Wireless Optical Mouse",
    confidence: "96% match",
  },
  {
    badge: "Invoice AI • MRP & GST",
    source: "Purchase Invoice PDF / JPG",
    target: "MRP Verified • 18% GST Checked",
    confidence: "100% verified",
  },
  {
    badge: "Business Copilot",
    source: '"Which stores led revenue?"',
    target: "West Store leads with $1,380 revenue",
    confidence: "Live Data",
  },
];

export function AuthCard({ initialMode = "register", onBack, onSuccess }: AuthCardProps) {
  const { brandTheme } = useBrandTheme();
  const [mode, setMode] = useState<"login" | "register">(initialMode);
  const [orgName, setOrgName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeSlide, setActiveSlide] = useState(0);

  useEffect(() => {
    setMode(initialMode);
  }, [initialMode]);

  useEffect(() => {
    const id = setInterval(() => {
      setActiveSlide((s) => (s + 1) % LIVE_PIPELINES.length);
    }, 3200);
    return () => clearInterval(id);
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res =
        mode === "register"
          ? await api.register(orgName.trim(), email.trim(), password)
          : await api.login(email.trim(), password);
      onSuccess(res.access_token, email.trim());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed");
    } finally {
      setLoading(false);
    }
  }

  const current = LIVE_PIPELINES[activeSlide];

  return (
    <div className={`min-h-screen grid grid-cols-1 lg:grid-cols-12 ${brandTheme.heroBg} text-white overflow-hidden relative transition-colors duration-500`}>
      <Neural3DCanvas className="absolute inset-0 w-full h-full opacity-75" />

      <div
        aria-hidden="true"
        className={`pointer-events-none absolute -top-28 -left-24 h-96 w-96 rounded-full ${brandTheme.glowClass} blur-3xl animate-pulse-glow`}
      />

      {/* Left Hero Showcase */}
      <section className="relative z-10 lg:col-span-7 p-8 sm:p-12 lg:p-16 flex flex-col justify-between border-b lg:border-b-0 lg:border-r border-white/10">
        <div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <img src="/logo.png" alt="Business Copilot AI Logo" className="h-9 w-9 rounded-xl shadow-md ring-1 ring-white/20" />
              <span className="font-bold tracking-tight text-sm sm:text-base">Business Copilot AI</span>
            </div>
            <div className="flex items-center gap-2">
              <ThemeSwitcher dark />
              {onBack && (
                <button
                  type="button"
                  onClick={onBack}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-white/20 bg-white/5 hover:bg-white/15 text-xs font-semibold cursor-pointer"
                >
                  <ArrowLeft className="h-3.5 w-3.5" /> Home
                </button>
              )}
            </div>
          </div>

          <h1 className="mt-8 text-3xl sm:text-5xl font-bold tracking-tight leading-[1.1] text-white max-w-2xl">
            Smart{" "}
            <span className={`bg-gradient-to-r ${brandTheme.accentText} bg-clip-text text-transparent`}>
              Business Operations
            </span>{" "}
            for Every Organization.
          </h1>
          <p className="mt-4 text-sm sm:text-base text-slate-300 max-w-xl leading-relaxed">
            Upload orders, inventory, and invoices (PDF, JPG, CSV, Excel), auto-map B2B/B2C items to your Master
            Catalog, and get instant answers from your Business Copilot.
          </p>
        </div>

        {/* 3D Floating Pipeline Card */}
        <div className="my-10 max-w-xl">
          <Tilt3DCard intensity={10}>
            <div className="animate-float-3d rounded-2xl border border-white/20 bg-slate-900/75 backdrop-blur-xl p-5 shadow-2xl">
              <div className="flex items-center justify-between text-xs mb-3">
                <span className="inline-flex items-center gap-1.5 font-semibold text-cyan-300">
                  <Sparkles className="h-3.5 w-3.5" /> {current.badge}
                </span>
                <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/30 text-emerald-300 font-mono">
                  {current.confidence}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-11 gap-2 items-center">
                <div className="sm:col-span-5 rounded-xl bg-white/5 border border-white/10 p-3">
                  <p className="text-[10px] uppercase tracking-wider text-slate-400">Input</p>
                  <p className="text-xs sm:text-sm font-medium text-white mt-1 truncate">{current.source}</p>
                </div>

                <div className="sm:col-span-1 flex justify-center">
                  <div className="h-7 w-7 rounded-full bg-white/15 flex items-center justify-center">
                    <ArrowRight className="h-3.5 w-3.5 text-cyan-300" />
                  </div>
                </div>

                <div className="sm:col-span-5 rounded-xl bg-white/10 border border-white/15 p-3">
                  <p className="text-[10px] uppercase tracking-wider text-cyan-300">Automated Result</p>
                  <p className="text-xs sm:text-sm font-medium text-white mt-1 truncate">{current.target}</p>
                </div>
              </div>

              <div className="mt-3 h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
                <div className="h-full w-1/2 rounded-full bg-gradient-to-r from-cyan-400 via-blue-500 to-emerald-400 animate-beam" />
              </div>
            </div>
          </Tilt3DCard>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 max-w-2xl text-xs">
          <div className="rounded-xl border border-white/10 bg-white/5 backdrop-blur-md p-3.5">
            <Layers className="h-4 w-4 text-cyan-300 mb-1.5" />
            <p className="font-semibold text-white">B2B &amp; B2C Automap</p>
            <p className="text-slate-400 mt-0.5">Maps new org items to Master Catalog.</p>
          </div>
          <div className="rounded-xl border border-white/10 bg-white/5 backdrop-blur-md p-3.5">
            <Receipt className="h-4 w-4 text-amber-300 mb-1.5" />
            <p className="font-semibold text-white">Invoice MRP &amp; GST</p>
            <p className="text-slate-400 mt-0.5">Extracts &amp; stores sales/purchase bills.</p>
          </div>
          <div className="rounded-xl border border-white/10 bg-white/5 backdrop-blur-md p-3.5">
            <Cpu className="h-4 w-4 text-emerald-300 mb-1.5" />
            <p className="font-semibold text-white">Business Copilot</p>
            <p className="text-slate-400 mt-0.5">Answers directly from your data.</p>
          </div>
        </div>
      </section>

      {/* Right 3D Dark Glassmorphic Auth Card */}
      <section className="relative z-10 lg:col-span-5 flex items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-md">
          <Tilt3DCard intensity={7}>
            <div className={`rounded-3xl bg-black/55 backdrop-blur-2xl border ${brandTheme.cardBorder} p-8 text-white shadow-2xl`}>
              <div className="flex items-center justify-between mb-6">
                <div>
                  <h2 className="text-xl font-bold tracking-tight text-white">
                    {mode === "register" ? "Launch New Workspace" : "Welcome Back"}
                  </h2>
                  <p className="text-xs text-slate-400 mt-1">
                    {mode === "register"
                      ? "Create an organization & start automating."
                      : "Sign in to access your 3D dashboard & AI tools."}
                  </p>
                </div>
                <img src="/logo.png" alt="Business Copilot AI" className="h-10 w-10 rounded-2xl shadow-md ring-1 ring-white/20" />
              </div>

              <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-white/5 border border-white/10 p-1 mb-6">
                <button
                  type="button"
                  onClick={() => {
                    setMode("register");
                    setError(null);
                  }}
                  className={`py-2 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                    mode === "register" ? "bg-white/15 text-white shadow-sm" : "text-slate-400 hover:text-white"
                  }`}
                >
                  Create Organization
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode("login");
                    setError(null);
                  }}
                  className={`py-2 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                    mode === "login" ? "bg-white/15 text-white shadow-sm" : "text-slate-400 hover:text-white"
                  }`}
                >
                  Sign In
                </button>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                {mode === "register" && (
                  <div>
                    <label htmlFor="org-name" className="block text-xs font-semibold text-slate-300 mb-1.5">
                      Organization Name
                    </label>
                    <div className="relative">
                      <Building2 className="h-4 w-4 text-slate-400 absolute left-3 top-2.5" />
                      <input
                        id="org-name"
                        type="text"
                        required
                        value={orgName}
                        onChange={(e) => setOrgName(e.target.value)}
                        placeholder="Acme B2B Supply"
                        className="w-full pl-9 pr-3 py-2 text-sm border border-white/15 rounded-xl bg-white/5 text-white placeholder:text-slate-500 focus:border-purple-400 focus:outline-none transition"
                      />
                    </div>
                  </div>
                )}

                <div>
                  <label htmlFor="email" className="block text-xs font-semibold text-slate-300 mb-1.5">
                    Work Email
                  </label>
                  <div className="relative">
                    <Mail className="h-4 w-4 text-slate-400 absolute left-3 top-2.5" />
                    <input
                      id="email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="owner@company.com"
                      className="w-full pl-9 pr-3 py-2 text-sm border border-white/15 rounded-xl bg-white/5 text-white placeholder:text-slate-500 focus:border-purple-400 focus:outline-none transition"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="password" className="block text-xs font-semibold text-slate-300 mb-1.5">
                    Password
                  </label>
                  <div className="relative">
                    <Lock className="h-4 w-4 text-slate-400 absolute left-3 top-2.5" />
                    <input
                      id="password"
                      type="password"
                      required
                      minLength={8}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="At least 8 characters"
                      className="w-full pl-9 pr-3 py-2 text-sm border border-white/15 rounded-xl bg-white/5 text-white placeholder:text-slate-500 focus:border-purple-400 focus:outline-none transition"
                    />
                  </div>
                </div>

                {error && (
                  <div className="rounded-xl bg-rose-500/15 border border-rose-400/30 px-3.5 py-2.5 text-xs text-rose-200">
                    {error}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className={`w-full py-2.5 px-4 rounded-xl ${brandTheme.gradientBtn} hover:brightness-110 disabled:opacity-60 text-white text-sm font-semibold shadow-lg transition-all cursor-pointer flex items-center justify-center gap-2`}
                >
                  <Sparkles className="h-4 w-4" />
                  {loading
                    ? "Authenticating..."
                    : mode === "register"
                    ? "Create Organization & Enter"
                    : "Sign In to Workspace"}
                </button>
              </form>
            </div>
          </Tilt3DCard>
        </div>
      </section>
    </div>
  );
}
