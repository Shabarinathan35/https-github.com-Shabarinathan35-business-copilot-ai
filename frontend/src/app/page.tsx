"use client";

import { useCallback, useEffect, useState } from "react";
import {
  BarChart3,
  FileSearch,
  Layers,
  LogOut,
  MessageSquareText,
  Receipt,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Upload,
} from "lucide-react";
import { AdminPanel } from "@/components/AdminPanel";
import { AuthCard } from "@/components/AuthCard";
import { AutoMapPanel } from "@/components/AutoMapPanel";
import { CopilotChat } from "@/components/CopilotChat";
import { DashboardView } from "@/components/DashboardView";
import { InvoicePanel } from "@/components/InvoicePanel";
import { InvoiceScannerWorkspace } from "@/components/InvoiceScannerWorkspace";
import { LandingPage } from "@/components/LandingPage";
import { Neural3DCanvas } from "@/components/Scene3D";
import { SmartExtractorPanel } from "@/components/SmartExtractorPanel";
import { UploadPanel } from "@/components/UploadPanel";
import {
  api,
  type ChatHistoryItem,
  type InventoryItem,
  type PendingOrder,
  type SalesDashboard,
} from "@/lib/api";

type Tab = "scanner" | "automap" | "chat" | "dashboard" | "extractor" | "invoices" | "upload" | "admin";

export default function HomePage() {
  const [token, setToken] = useState<string | null>(null);
  const [email, setEmail] = useState<string | null>(null);
  const [authView, setAuthView] = useState<"landing" | "login" | "register">("landing");
  // Default to 01 • Invoice & File Scanner immediately after login (per reference design)
  const [tab, setTab] = useState<Tab>("scanner");
  const [automapCategory, setAutomapCategory] = useState<string | undefined>(undefined);
  const [uploadTrigger, setUploadTrigger] = useState(0);

  const [loading, setLoading] = useState(false);
  const [sales, setSales] = useState<SalesDashboard | null>(null);
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [pending, setPending] = useState<PendingOrder[]>([]);
  const [history, setHistory] = useState<ChatHistoryItem[]>([]);
  const [quickPrompt, setQuickPrompt] = useState("");
  const [pendingQuestion, setPendingQuestion] = useState<string | null>(null);

  useEffect(() => {
    const savedToken = localStorage.getItem("copilot_token");
    const savedEmail = localStorage.getItem("copilot_email");
    if (savedToken) {
      setToken(savedToken);
      setEmail(savedEmail);
    }
  }, []);

  const refreshAll = useCallback(async (authToken: string) => {
    setLoading(true);
    try {
      const [s, inv, pend, hist] = await Promise.all([
        api.salesDashboard(authToken),
        api.inventoryDashboard(authToken),
        api.pendingOrders(authToken),
        api.history(authToken),
      ]);
      setSales(s);
      setInventory(inv.reorder);
      setPending(pend.orders);
      setHistory(hist);
    } catch {
      // ignore if token expired; user can sign out
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (token) {
      refreshAll(token);
    }
  }, [token, refreshAll]);

  function handleAuthSuccess(newToken: string, userEmail: string) {
    localStorage.setItem("copilot_token", newToken);
    localStorage.setItem("copilot_email", userEmail);
    setToken(newToken);
    setEmail(userEmail);
    setTab("scanner");
  }

  function handleLogout() {
    localStorage.removeItem("copilot_token");
    localStorage.removeItem("copilot_email");
    setToken(null);
    setEmail(null);
    setAuthView("landing");
    setSales(null);
    setInventory([]);
    setPending([]);
    setHistory([]);
  }

  function handleQuickAsk(e: React.FormEvent) {
    e.preventDefault();
    const q = quickPrompt.trim();
    if (!q) return;
    setPendingQuestion(q);
    setQuickPrompt("");
    setTab("chat");
  }

  if (!token) {
    if (authView === "landing") {
      return <LandingPage onGetStarted={(mode) => setAuthView(mode)} />;
    }
    return (
      <AuthCard
        initialMode={authView}
        onBack={() => setAuthView("landing")}
        onSuccess={handleAuthSuccess}
      />
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#0B0713] text-white relative overflow-x-hidden">
      <Neural3DCanvas className="fixed inset-0 w-full h-full opacity-30 pointer-events-none" />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed -top-24 left-1/4 h-80 w-80 rounded-full bg-purple-600/20 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed bottom-0 right-10 h-80 w-80 rounded-full bg-amber-500/10 blur-3xl"
      />

      {/* Unified Top Workflow Navigation Bar (matching Reference Images 1 & 2) */}
      <header className="sticky top-0 z-30 bg-[#0E091A]/90 backdrop-blur-xl border-b border-white/10">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          {/* Logo */}
          <button
            type="button"
            onClick={() => setTab("scanner")}
            className="flex items-center gap-2.5 shrink-0 cursor-pointer"
          >
            <img
              src="/logo.png"
              alt="Business Copilot AI Logo"
              className="h-9 w-9 rounded-xl object-cover ring-1 ring-white/20 shadow-lg"
            />
            <div className="text-left">
              <span className="font-bold tracking-tight text-sm sm:text-base block leading-none text-white">
                Business Copilot AI
              </span>
              <span className="text-[10px] text-purple-300/80">3D Operations &amp; Automation Suite</span>
            </div>
          </button>

          {/* Primary Workflow Step Tabs */}
          <nav className="hidden md:flex items-center gap-1 lg:gap-2">
            <StepTab
              active={tab === "scanner"}
              onClick={() => setTab("scanner")}
              label="01 • Invoice & File Scanner"
              icon={<FileSearch className="h-3.5 w-3.5" />}
            />
            <StepTab
              active={tab === "automap"}
              onClick={() => setTab("automap")}
              label="02 • AI Item Automapping"
              icon={<Layers className="h-3.5 w-3.5" />}
            />
            <StepTab
              active={tab === "chat"}
              onClick={() => setTab("chat")}
              label="Business Copilot Answer"
              icon={<MessageSquareText className="h-3.5 w-3.5" />}
            />
          </nav>

          {/* Right Action CTAs */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                setTab("scanner");
                setUploadTrigger((n) => n + 1);
              }}
              className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-purple-600 via-fuchsia-500 to-amber-400 hover:brightness-110 text-white text-xs font-bold shadow-[0_0_20px_-6px_rgba(168,85,247,0.75)] cursor-pointer transition"
            >
              + Upload New Document
            </button>
            <button
              type="button"
              onClick={() => refreshAll(token)}
              title="Refresh data"
              className="inline-flex items-center justify-center h-9 w-9 rounded-xl border border-white/15 bg-white/5 hover:bg-white/10 text-amber-300 cursor-pointer transition"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            </button>
            <button
              type="button"
              onClick={handleLogout}
              title={email ? `Sign out (${email})` : "Sign out"}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-white/15 bg-white/5 hover:bg-white/10 text-xs font-medium text-slate-200 cursor-pointer transition"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden xl:inline">Sign Out</span>
            </button>
          </div>
        </div>

        {/* Secondary Compact Workspace Strip (keeps all modules 1 click away + mobile tabs) */}
        <div className="border-t border-white/5 bg-[#0B0713]/75">
          <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-1.5 flex items-center justify-between gap-3 overflow-x-auto">
            <div className="flex items-center gap-1.5 text-[11px] shrink-0">
              <MiniTab active={tab === "scanner"} onClick={() => setTab("scanner")} icon={<FileSearch className="h-3 w-3" />} label="Scanner" className="md:hidden" />
              <MiniTab active={tab === "automap"} onClick={() => setTab("automap")} icon={<Layers className="h-3 w-3" />} label="Automap" className="md:hidden" />
              <MiniTab active={tab === "chat"} onClick={() => setTab("chat")} icon={<MessageSquareText className="h-3 w-3" />} label="Copilot" className="md:hidden" />
              <MiniTab active={tab === "dashboard"} onClick={() => setTab("dashboard")} icon={<BarChart3 className="h-3 w-3" />} label="3D Overview" />
              <MiniTab active={tab === "extractor"} onClick={() => setTab("extractor")} icon={<Sparkles className="h-3 w-3" />} label="Smart Extractor" />
              <MiniTab active={tab === "invoices"} onClick={() => setTab("invoices")} icon={<Receipt className="h-3 w-3" />} label="Invoice Ledger" />
              <MiniTab active={tab === "upload"} onClick={() => setTab("upload")} icon={<Upload className="h-3 w-3" />} label="Data Upload" />
              <MiniTab active={tab === "admin"} onClick={() => setTab("admin")} icon={<ShieldCheck className="h-3 w-3" />} label="Admin Master" />
            </div>

            <form onSubmit={handleQuickAsk} className="hidden lg:flex items-center relative w-72">
              <Sparkles className="h-3 w-3 text-purple-300 absolute left-2.5 pointer-events-none" />
              <input
                type="text"
                value={quickPrompt}
                onChange={(e) => setQuickPrompt(e.target.value)}
                placeholder="Ask Business Copilot..."
                className="w-full pl-7 pr-2 py-1 text-[11px] border border-white/10 rounded-lg bg-white/5 text-white placeholder:text-slate-500 focus:border-purple-400 focus:outline-none"
              />
            </form>
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="relative z-10 flex-1 max-w-[1440px] w-full mx-auto p-4 sm:p-6">
        {tab === "scanner" && (
          <InvoiceScannerWorkspace
            token={token}
            externalUploadTrigger={uploadTrigger}
            onProceedToAutomap={(category) => {
              setAutomapCategory(category);
              setTab("automap");
            }}
          />
        )}
        {tab === "automap" && <AutoMapPanel token={token} initialCategory={automapCategory} />}
        {tab === "dashboard" && (
          <DashboardView
            sales={sales}
            inventory={inventory}
            pending={pending}
            loading={loading}
            onGoToUpload={() => setTab("upload")}
            onGoToAutomap={() => setTab("automap")}
          />
        )}
        {tab === "extractor" && <SmartExtractorPanel token={token} />}
        {tab === "invoices" && <InvoicePanel token={token} />}
        {tab === "chat" && (
          <CopilotChat
            token={token}
            history={history}
            initialQuestion={pendingQuestion}
            onConsumedInitial={() => setPendingQuestion(null)}
            onNewMessage={() => refreshAll(token)}
          />
        )}
        {tab === "upload" && <UploadPanel token={token} onUploaded={() => refreshAll(token)} />}
        {tab === "admin" && <AdminPanel token={token} />}
      </main>
    </div>
  );
}

function StepTab({
  active,
  onClick,
  label,
  icon,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
  icon: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`relative inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
        active
          ? "bg-purple-500/20 text-amber-100 border border-purple-400/40 shadow-[0_0_20px_-8px_rgba(168,85,247,0.8)]"
          : "text-slate-300 hover:text-white hover:bg-white/5 border border-transparent"
      }`}
    >
      {icon}
      <span>{label}</span>
      {active && (
        <span className="absolute -bottom-[11px] inset-x-3 h-[2px] rounded-full bg-gradient-to-r from-purple-400 via-fuchsia-400 to-amber-300" />
      )}
    </button>
  );
}

function MiniTab({
  active,
  onClick,
  icon,
  label,
  className = "",
}: {
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg font-medium transition cursor-pointer ${className} ${
        active ? "bg-white/15 text-amber-200" : "text-slate-400 hover:text-white hover:bg-white/5"
      }`}
    >
      {icon}
      <span>{label}</span>
    </button>
  );
}
