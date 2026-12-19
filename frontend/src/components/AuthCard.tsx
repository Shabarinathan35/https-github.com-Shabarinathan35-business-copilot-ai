"use client";

import { useEffect, useState } from "react";
import {
  ArrowRight,
  Building2,
  Cpu,
  Database,
  Layers,
  Lock,
  Mail,
  ShieldCheck,
  Sparkles,
  Terminal,
} from "lucide-react";
import { api } from "@/lib/api";
import { Neural3DCanvas, Tilt3DCard } from "@/components/Scene3D";

interface AuthCardProps {
  onSuccess: (token: string, email: string) => void;
}

const LIVE_PIPELINES = [
  {
    badge: "B2B → Master Catalog",
    source: "WL Optical Mouse (Box/10)",
    target: "MST-001 • Wireless Optical Mouse",
    confidence: "94%",
  },
  {
    badge: "B2C → Master Catalog",
    source: "Ergo Mesh Office Chair",
    target: "MST-010 • Ergonomic Mesh Office Chair",
    confidence: "98%",
  },
  {
    badge: "Tenant SQL Guard",
    source: '"Top revenue stores this week?"',
    target: "WITH orders AS (org_id = :id) SELECT store...",
    confidence: "100%",
  },
];

export function AuthCard({ onSuccess }: AuthCardProps) {
  const [mode, setMode] = useState<"login" | "register">("register");
  const [orgName, setOrgName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeSlide, setActiveSlide] = useState(0);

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
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-12 bg-[#020617] text-white overflow-hidden relative">
      {/* Ambient 3D Neural Mesh Background */}
      <Neural3DCanvas className="absolute inset-0 w-full h-full opacity-75" />

      {/* Ambient radial orbs */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-28 -left-24 h-96 w-96 rounded-full bg-indigo-600/25 blur-3xl animate-pulse-glow"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute bottom-0 right-1/3 h-80 w-80 rounded-full bg-cyan-500/20 blur-3xl animate-pulse-glow"
      />

      {/* Left Hero Showcase */}
      <section className="relative z-10 lg:col-span-7 p-8 sm:p-12 lg:p-16 flex flex-col justify-between border-b lg:border-b-0 lg:border-r border-white/10">
        <div>
          <div className="inline-flex items-center gap-2.5 px-3.5 py-1.5 rounded-full bg-white/10 border border-white/15 backdrop-blur-md text-xs font-medium text-cyan-200">
            <span className="h-2 w-2 rounded-full bg-amber-400 animate-ping" />
            Business Copilot AI • 3D Operations &amp; Automapping
          </div>

          <h1 className="mt-7 text-3xl sm:text-5xl font-bold tracking-tight leading-[1.1] text-white max-w-2xl">
            Unified{" "}
            <span className="bg-gradient-to-r from-cyan-300 via-blue-400 to-amber-300 bg-clip-text text-transparent">
              AI Automapping
            </span>{" "}
            &amp; Tenant-Isolated Analytics.
          </h1>
          <p className="mt-4 text-sm sm:text-base text-slate-300 max-w-xl leading-relaxed">
            Onboard any B2B, B2C, wholesale, or retail organization in seconds. Automatically map supplier SKUs to
            your Master Catalog and query live ledgers in plain English.
          </p>
        </div>

        {/* 3D Floating Holographic Card Stack */}
        <div className="my-10 max-w-xl">
          <Tilt3DCard intensity={10}>
            <div className="animate-float-3d rounded-2xl border border-cyan-400/30 bg-slate-900/75 backdrop-blur-xl p-5 shadow-[0_25px_70px_-15px_rgba(37,99,235,0.45)]">
              <div className="flex items-center justify-between text-xs mb-3">
                <span className="inline-flex items-center gap-1.5 font-semibold text-cyan-300">
                  <Sparkles className="h-3.5 w-3.5" /> {current.badge}
                </span>
                <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/30 text-emerald-300 font-mono">
                  {current.confidence} match
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-11 gap-2 items-center">
                <div className="sm:col-span-5 rounded-xl bg-white/5 border border-white/10 p-3">
                  <p className="text-[10px] uppercase tracking-wider text-slate-400">Incoming Org Item</p>
                  <p className="text-xs sm:text-sm font-medium text-white mt-1 truncate">{current.source}</p>
                </div>

                <div className="sm:col-span-1 flex justify-center">
                  <div className="h-7 w-7 rounded-full bg-gradient-to-tr from-blue-500 to-cyan-400 flex items-center justify-center shadow-lg shadow-cyan-500/30">
                    <ArrowRight className="h-3.5 w-3.5 text-slate-950" />
                  </div>
                </div>

                <div className="sm:col-span-5 rounded-xl bg-indigo-500/15 border border-indigo-400/30 p-3">
                  <p className="text-[10px] uppercase tracking-wider text-indigo-300">Master / Guarded Output</p>
                  <p className="text-xs sm:text-sm font-mono text-cyan-100 mt-1 truncate">{current.target}</p>
                </div>
              </div>

              <div className="mt-3 h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
                <div className="h-full w-1/2 rounded-full bg-gradient-to-r from-cyan-400 via-blue-500 to-amber-400 animate-beam" />
              </div>
            </div>
          </Tilt3DCard>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 max-w-2xl text-xs">
          <div className="rounded-xl border border-white/10 bg-white/5 backdrop-blur-md p-3.5">
            <Layers className="h-4 w-4 text-cyan-300 mb-1.5" />
            <p className="font-semibold text-white">B2B &amp; B2C Ready</p>
            <p className="text-slate-400 mt-0.5">Auto-maps new org SKUs to existing Master Items.</p>
          </div>
          <div className="rounded-xl border border-white/10 bg-white/5 backdrop-blur-md p-3.5">
            <ShieldCheck className="h-4 w-4 text-amber-300 mb-1.5" />
            <p className="font-semibold text-white">Tenant CTE Guard</p>
            <p className="text-slate-400 mt-0.5">Read-only SQL isolated per organization.</p>
          </div>
          <div className="rounded-xl border border-white/10 bg-white/5 backdrop-blur-md p-3.5">
            <Cpu className="h-4 w-4 text-indigo-300 mb-1.5" />
            <p className="font-semibold text-white">Hybrid AI Engine</p>
            <p className="text-slate-400 mt-0.5">Groq / Gemini / Ollama + instant similarity fallback.</p>
          </div>
        </div>
      </section>

      {/* Right 3D Glassmorphic Auth Card */}
      <section className="relative z-10 lg:col-span-5 flex items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-md">
          <Tilt3DCard intensity={7}>
            <div className="rounded-3xl bg-white/95 backdrop-blur-2xl border border-white/40 p-8 text-[#0F172A] shadow-[0_30px_90px_-20px_rgba(56,189,248,0.35)]">
              <div className="flex items-center justify-between mb-6">
                <div>
                  <h2 className="text-xl font-bold tracking-tight text-[#0F172A]">
                    {mode === "register" ? "Launch New Workspace" : "Welcome Back"}
                  </h2>
                  <p className="text-xs text-slate-500 mt-1">
                    {mode === "register"
                      ? "Create an organization & start automapping items."
                      : "Sign in to access your 3D dashboard & AI tools."}
                  </p>
                </div>
                <div className="h-10 w-10 rounded-2xl bg-gradient-to-br from-blue-600 to-cyan-500 flex items-center justify-center text-white shadow-lg shadow-blue-500/30">
                  <Database className="h-5 w-5" />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-slate-100 p-1 mb-6">
                <button
                  type="button"
                  onClick={() => {
                    setMode("register");
                    setError(null);
                  }}
                  className={`py-2 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                    mode === "register"
                      ? "bg-white text-blue-700 shadow-sm"
                      : "text-slate-600 hover:text-slate-900"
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
                    mode === "login"
                      ? "bg-white text-blue-700 shadow-sm"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  Sign In
                </button>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                {mode === "register" && (
                  <div>
                    <label htmlFor="org-name" className="block text-xs font-semibold text-slate-700 mb-1.5">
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
                        className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-xl bg-white focus:border-blue-600 focus:outline-none transition"
                      />
                    </div>
                  </div>
                )}

                <div>
                  <label htmlFor="email" className="block text-xs font-semibold text-slate-700 mb-1.5">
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
                      className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-xl bg-white focus:border-blue-600 focus:outline-none transition"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="password" className="block text-xs font-semibold text-slate-700 mb-1.5">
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
                      className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-xl bg-white focus:border-blue-600 focus:outline-none transition"
                    />
                  </div>
                </div>

                {error && (
                  <div className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs text-rose-700">
                    {error}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-blue-700 via-indigo-600 to-cyan-600 hover:brightness-110 disabled:opacity-60 text-white text-sm font-semibold shadow-lg shadow-blue-600/30 transition-all cursor-pointer flex items-center justify-center gap-2"
                >
                  <Terminal className="h-4 w-4" />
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
