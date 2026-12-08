"use client";

import { useState } from "react";
import { Building2, Database, Lock, Mail, ShieldCheck, Terminal } from "lucide-react";
import { api } from "@/lib/api";

interface AuthCardProps {
  onSuccess: (token: string, email: string) => void;
}

export function AuthCard({ onSuccess }: AuthCardProps) {
  const [mode, setMode] = useState<"login" | "register">("register");
  const [orgName, setOrgName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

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
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-12 bg-[#F8FAFC]">
      <section className="lg:col-span-7 bg-[#0F172A] text-white p-8 sm:p-12 lg:p-16 flex flex-col justify-between border-b lg:border-b-0 lg:border-r border-slate-800">
        <div>
          <div className="inline-flex items-center gap-2.5 text-sm font-semibold tracking-tight text-blue-200">
            <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
            Business Copilot AI
          </div>
          <h1 className="mt-8 text-3xl sm:text-4xl lg:text-5xl font-semibold tracking-tight leading-tight text-white max-w-xl">
            Ask your operations data anything, with tenant-isolated SQL.
          </h1>
          <p className="mt-4 text-sm sm:text-base text-slate-300 max-w-lg leading-relaxed">
            Upload orders and inventory spreadsheets, track store revenue in real time, and query your ledger in plain
            English with zero external API fees.
          </p>
        </div>

        <div className="mt-10 space-y-4 max-w-xl">
          <div className="rounded-xl border border-slate-800 bg-slate-900/90 p-4">
            <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
              <span className="inline-flex items-center gap-1.5 font-medium text-blue-300">
                <Terminal className="h-3.5 w-3.5" /> SQL Guard Pipeline
              </span>
              <span className="font-mono text-emerald-400">Read-only • Tenant CTE</span>
            </div>
            <pre className="text-xs font-mono text-slate-200 overflow-x-auto leading-relaxed">
              <code>{`Question: "Which stores led revenue this week?"
Guard:    WITH orders AS (SELECT * FROM orders WHERE organization_id = :org_id)
          SELECT store, SUM(amount) AS revenue FROM orders GROUP BY store LIMIT 200`}</code>
            </pre>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-slate-300">
            <div className="flex items-start gap-2.5 rounded-lg border border-slate-800/80 bg-slate-900/50 p-3">
              <ShieldCheck className="h-4 w-4 text-amber-400 shrink-0 mt-0.5" />
              <div>
                <p className="font-medium text-white">Tenant Isolation</p>
                <p className="text-slate-400 mt-0.5">Every query is rewritten with organization-scoped CTEs.</p>
              </div>
            </div>
            <div className="flex items-start gap-2.5 rounded-lg border border-slate-800/80 bg-slate-900/50 p-3">
              <Database className="h-4 w-4 text-blue-400 shrink-0 mt-0.5" />
              <div>
                <p className="font-medium text-white">Zero AI API Cost</p>
                <p className="text-slate-400 mt-0.5">SQL dashboards + local open-weights LLM via Ollama.</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="lg:col-span-5 flex items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-md bg-white border border-[#DBEAFE] rounded-2xl p-8">
          <div className="mb-6">
            <h2 className="text-xl font-semibold text-[#0F172A]">
              {mode === "register" ? "Create your workspace" : "Sign in to workspace"}
            </h2>
            <p className="text-xs text-[#475569] mt-1">
              {mode === "register"
                ? "Sets up your organization and owner account."
                : "Enter your credentials to access dashboards and AI chat."}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-1 rounded-lg bg-[#E9EEF6] p-1 mb-6">
            <button
              type="button"
              onClick={() => {
                setMode("register");
                setError(null);
              }}
              className={`py-2 text-xs font-medium rounded-md transition cursor-pointer ${
                mode === "register" ? "bg-white text-[#1E40AF] shadow-xs" : "text-[#475569] hover:text-[#0F172A]"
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
              className={`py-2 text-xs font-medium rounded-md transition cursor-pointer ${
                mode === "login" ? "bg-white text-[#1E40AF] shadow-xs" : "text-[#475569] hover:text-[#0F172A]"
              }`}
            >
              Sign In
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === "register" && (
              <div>
                <label htmlFor="org-name" className="block text-xs font-medium text-[#0F172A] mb-1.5">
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
                    placeholder="Acme Retail Group"
                    className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:border-[#1E40AF] focus:outline-none"
                  />
                </div>
              </div>
            )}

            <div>
              <label htmlFor="email" className="block text-xs font-medium text-[#0F172A] mb-1.5">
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
                  className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:border-[#1E40AF] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label htmlFor="password" className="block text-xs font-medium text-[#0F172A] mb-1.5">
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
                  placeholder="Minimum 8 characters"
                  className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:border-[#1E40AF] focus:outline-none"
                />
              </div>
            </div>

            {error && (
              <div
                role="alert"
                className="rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-700"
              >
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 px-4 rounded-lg bg-[#1E40AF] hover:bg-[#1E3A8A] disabled:opacity-60 text-white text-sm font-medium transition cursor-pointer"
            >
              {loading
                ? "Authenticating..."
                : mode === "register"
                  ? "Create Organization"
                  : "Sign In"}
            </button>
          </form>
        </div>
      </section>
    </div>
  );
}
