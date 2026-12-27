"use client";

import { useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, Building2, Lock, Mail } from "lucide-react";
import { api } from "@/lib/api";

interface AuthCardProps {
  initialMode?: "login" | "register";
  onBack?: () => void;
  onSuccess: (token: string, email: string) => void;
}

const PIPELINE_EXAMPLES = [
  {
    label: "Item mapping",
    input: "WL Optical Mouse Bulk",
    output: "MST-001 · Wireless Optical Mouse",
    meta: "96% match",
  },
  {
    label: "Invoice scan",
    input: "Purchase invoice PDF / JPG",
    output: "MRP verified · 18% GST checked",
    meta: "Verified",
  },
  {
    label: "Stock audit",
    input: "Opening + purchase − sales = closing",
    output: "30 of 30 rows balanced",
    meta: "Exact",
  },
];

export function AuthCard({ initialMode = "register", onBack, onSuccess }: AuthCardProps) {
  const [mode, setMode] = useState<"login" | "register">(initialMode);
  const [orgName, setOrgName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setMode(initialMode);
  }, [initialMode]);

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

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-12 bg-[#141415] text-[#ededed]">
      {/* Left Context Column */}
      <section className="lg:col-span-7 p-8 sm:p-12 lg:p-16 flex flex-col justify-between border-b lg:border-b-0 lg:border-r border-white/[0.08] bg-[#0f0f10]">
        <div className="space-y-8">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-2.5">
              <img
                src="/logo.png"
                alt="Business Copilot AI"
                className="h-7 w-7 rounded-md object-cover border border-white/[0.12]"
              />
              <span className="font-medium tracking-tight text-[15px]">Business Copilot AI</span>
            </div>
            {onBack && (
              <button
                type="button"
                onClick={onBack}
                className="inline-flex items-center gap-1.5 text-[13px] text-[#a1a1a6] hover:text-[#ededed] transition-colors cursor-pointer"
              >
                <ArrowLeft className="h-4 w-4" strokeWidth={1.5} />
                Home
              </button>
            )}
          </div>

          <div className="space-y-4 max-w-xl">
            <h1 className="text-[32px] sm:text-[42px] font-medium tracking-[-0.025em] leading-[1.1] text-[#ededed]">
              Operations workspace for invoices, catalogs, and stock
            </h1>
            <p className="text-[15px] text-[#a1a1a6] leading-[1.6]">
              Scan supplier bills, align incoming SKUs to your master catalog, and verify opening-to-closing quantities in one workspace.
            </p>
          </div>
        </div>

        {/* Quiet Workflow Rows */}
        <div className="mt-12 rounded-xl border border-white/[0.08] bg-[#141415] divide-y divide-white/[0.06] max-w-xl">
          {PIPELINE_EXAMPLES.map((item) => (
            <div key={item.label} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="space-y-1 min-w-0">
                <p className="text-[12px] text-[#85858b]">{item.label}</p>
                <div className="flex flex-wrap items-center gap-2 text-[13px]">
                  <span className="text-[#a1a1a6]">{item.input}</span>
                  <ArrowRight className="h-3.5 w-3.5 text-[#85858b]" strokeWidth={1.5} />
                  <span className="text-[#ededed] font-medium">{item.output}</span>
                </div>
              </div>
              <span className="font-mono text-[12px] text-[#e5a93c] shrink-0 tabular-nums">{item.meta}</span>
            </div>
          ))}
        </div>
      </section>

      {/* Right Auth Form Column */}
      <section className="lg:col-span-5 flex items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-sm rounded-2xl bg-[#19191b] border border-white/[0.08] p-6 sm:p-8 space-y-6 animate-enter">
          <div className="space-y-1">
            <h2 className="text-[20px] font-medium tracking-[-0.01em] text-[#ededed]">
              {mode === "register" ? "Create organization" : "Sign in"}
            </h2>
            <p className="text-[13px] text-[#85858b]">
              {mode === "register"
                ? "Set up a workspace for your team"
                : "Access your scanner, catalog, and ledger"}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-1 rounded-lg bg-[#141415] border border-white/[0.06] p-1">
            <button
              type="button"
              onClick={() => {
                setMode("register");
                setError(null);
              }}
              className={`h-8 text-[13px] font-medium rounded-md transition-colors cursor-pointer ${
                mode === "register" ? "bg-[#232325] text-[#ededed]" : "text-[#85858b] hover:text-[#ededed]"
              }`}
            >
              Register
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("login");
                setError(null);
              }}
              className={`h-8 text-[13px] font-medium rounded-md transition-colors cursor-pointer ${
                mode === "login" ? "bg-[#232325] text-[#ededed]" : "text-[#85858b] hover:text-[#ededed]"
              }`}
            >
              Sign in
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === "register" && (
              <div className="space-y-1.5">
                <label htmlFor="org-name" className="block text-[12px] text-[#a1a1a6]">
                  Organization name
                </label>
                <div className="relative">
                  <Building2 className="h-4 w-4 text-[#85858b] absolute left-3 top-2.5" strokeWidth={1.5} />
                  <input
                    id="org-name"
                    type="text"
                    required
                    value={orgName}
                    onChange={(e) => setOrgName(e.target.value)}
                    placeholder="Acme Supply Co"
                    className="w-full h-9 pl-9 pr-3 text-[14px] border border-white/[0.08] rounded-lg bg-[#141415] text-[#ededed] placeholder:text-[#85858b] focus:border-[#e5a93c]/60 focus:outline-none transition-colors"
                  />
                </div>
              </div>
            )}

            <div className="space-y-1.5">
              <label htmlFor="email" className="block text-[12px] text-[#a1a1a6]">
                Work email
              </label>
              <div className="relative">
                <Mail className="h-4 w-4 text-[#85858b] absolute left-3 top-2.5" strokeWidth={1.5} />
                <input
                  id="email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@company.com"
                  className="w-full h-9 pl-9 pr-3 text-[14px] border border-white/[0.08] rounded-lg bg-[#141415] text-[#ededed] placeholder:text-[#85858b] focus:border-[#e5a93c]/60 focus:outline-none transition-colors"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="password" className="block text-[12px] text-[#a1a1a6]">
                Password
              </label>
              <div className="relative">
                <Lock className="h-4 w-4 text-[#85858b] absolute left-3 top-2.5" strokeWidth={1.5} />
                <input
                  id="password"
                  type="password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 8 characters"
                  className="w-full h-9 pl-9 pr-3 text-[14px] border border-white/[0.08] rounded-lg bg-[#141415] text-[#ededed] placeholder:text-[#85858b] focus:border-[#e5a93c]/60 focus:outline-none transition-colors"
                />
              </div>
            </div>

            {error && (
              <div className="rounded-lg bg-[#e5484d]/10 border border-[#e5484d]/30 px-3 py-2 text-[12px] text-[#f59c9f]">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full h-10 rounded-lg bg-[#ededed] text-[#141415] hover:bg-white disabled:opacity-60 text-[14px] font-medium transition-colors cursor-pointer active:scale-[0.98]"
            >
              {loading
                ? "Signing in"
                : mode === "register"
                ? "Create workspace"
                : "Sign in"}
            </button>
          </form>
        </div>
      </section>
    </div>
  );
}
