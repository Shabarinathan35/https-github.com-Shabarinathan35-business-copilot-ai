"use client";

import { useCallback, useEffect, useState } from "react";
import { BarChart3, FileSearch, Layers, LogOut, MessageSquareText, Receipt, RefreshCw, ShieldCheck, Sparkles, Upload } from "lucide-react";
import { AdminPanel } from "@/components/AdminPanel";
import { AuthCard } from "@/components/AuthCard";
import { AutoMapPanel } from "@/components/AutoMapPanel";
import { CopilotChat } from "@/components/CopilotChat";
import { DashboardView } from "@/components/DashboardView";
import { InvoicePanel } from "@/components/InvoicePanel";
import { LandingPage } from "@/components/LandingPage";
import { Neural3DCanvas } from "@/components/Scene3D";
import { SmartExtractorPanel } from "@/components/SmartExtractorPanel";
import { UploadPanel } from "@/components/UploadPanel";
import { useBrandTheme } from "@/lib/theme";
import {
  api,
  type ChatHistoryItem,
  type InventoryItem,
  type PendingOrder,
  type SalesDashboard,
} from "@/lib/api";

type Tab = "dashboard" | "extractor" | "automap" | "invoices" | "chat" | "upload" | "admin";

export default function HomePage() {
  const { brandTheme } = useBrandTheme();
  const [token, setToken] = useState<string | null>(null);
  const [email, setEmail] = useState<string | null>(null);
  const [authView, setAuthView] = useState<"landing" | "login" | "register">("landing");
  const [tab, setTab] = useState<Tab>("dashboard");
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
    <div className="min-h-screen flex flex-col lg:flex-row bg-[#0B0713] text-white relative overflow-x-hidden">
      <Neural3DCanvas className="fixed inset-0 w-full h-full opacity-35 pointer-events-none" />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed -top-24 left-1/4 h-80 w-80 rounded-full bg-purple-600/20 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed bottom-0 right-10 h-80 w-80 rounded-full bg-amber-500/10 blur-3xl"
      />

      {/* Left Navigation Rail */}
      <aside className={`relative z-20 lg:w-64 ${brandTheme.railBg} text-white shrink-0 flex flex-col justify-between border-b lg:border-b-0 lg:border-r border-white/10`}>
        <div className="p-4 sm:p-5">
          <div className="flex items-center justify-between lg:justify-start gap-2.5">
            <div className="flex items-center gap-2.5">
              <img
                src="/logo.png"
                alt="Business Copilot AI Logo"
                className="h-9 w-9 rounded-xl object-cover ring-1 ring-white/20 shadow-lg"
              />
              <div>
                <span className="font-bold tracking-tight text-sm sm:text-base block leading-none">Business Copilot</span>
                <span className="text-[10px] text-purple-300/80">Amethyst 3D Suite</span>
              </div>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className="lg:hidden inline-flex items-center gap-1 text-xs text-slate-300 hover:text-white cursor-pointer"
            >
              <LogOut className="h-4 w-4" /> Sign Out
            </button>
          </div>

          <nav className="mt-6 grid grid-cols-2 sm:grid-cols-5 lg:grid-cols-1 gap-1.5">
            <NavItem
              active={tab === "dashboard"}
              onClick={() => setTab("dashboard")}
              icon={<BarChart3 className="h-4 w-4" />}
              label="3D Overview"
              activeClass={brandTheme.gradientBtn}
            />
            <NavItem
              active={tab === "extractor"}
              onClick={() => setTab("extractor")}
              icon={<FileSearch className="h-4 w-4" />}
              label="Smart Extractor"
              activeClass={brandTheme.gradientBtn}
            />
            <NavItem
              active={tab === "automap"}
              onClick={() => setTab("automap")}
              icon={<Layers className="h-4 w-4" />}
              label="AI Automapping"
              activeClass={brandTheme.gradientBtn}
            />
            <NavItem
              active={tab === "invoices"}
              onClick={() => setTab("invoices")}
              icon={<Receipt className="h-4 w-4" />}
              label="Invoice AI"
              activeClass={brandTheme.gradientBtn}
            />
            <NavItem
              active={tab === "chat"}
              onClick={() => setTab("chat")}
              icon={<MessageSquareText className="h-4 w-4" />}
              label="Business Copilot"
              activeClass={brandTheme.gradientBtn}
            />
            <NavItem
              active={tab === "upload"}
              onClick={() => setTab("upload")}
              icon={<Upload className="h-4 w-4" />}
              label="Data Upload"
              activeClass={brandTheme.gradientBtn}
            />
            <NavItem
              active={tab === "admin"}
              onClick={() => setTab("admin")}
              icon={<ShieldCheck className="h-4 w-4" />}
              label="Admin Master"
              activeClass={brandTheme.gradientBtn}
            />
          </nav>
        </div>

        <div className="hidden lg:block p-5 border-t border-white/10 space-y-3">
          {email && (
            <div className="text-xs">
              <p className="text-slate-400">Signed in as</p>
              <p className="text-slate-200 font-medium truncate mt-0.5">{email}</p>
            </div>
          )}
          <button
            type="button"
            onClick={handleLogout}
            className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-xl border border-white/15 bg-white/5 text-xs font-medium text-slate-200 hover:bg-white/10 transition cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" /> Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="relative z-10 flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-20 bg-[#0B0713]/80 backdrop-blur-xl border-b border-white/10 px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <form onSubmit={handleQuickAsk} className="flex-1 max-w-2xl relative flex items-center">
            <Sparkles className="h-4 w-4 text-purple-300 absolute left-3.5 pointer-events-none" />
            <input
              type="text"
              value={quickPrompt}
              onChange={(e) => setQuickPrompt(e.target.value)}
              placeholder="Ask Business Copilot (e.g., total sales by store, top-performing SKUs, low stock)..."
              className="w-full pl-10 pr-28 py-2 text-xs sm:text-sm border border-white/15 rounded-xl bg-white/5 text-white placeholder:text-slate-400 focus:bg-white/10 focus:border-purple-400 focus:outline-none transition"
            />
            <button
              type="submit"
              className="absolute right-1.5 px-2.5 py-1 rounded-lg bg-purple-500/25 border border-purple-400/30 text-[11px] font-semibold text-purple-200 hover:bg-purple-500/40 cursor-pointer transition"
            >
              AI Assistant
            </button>
          </form>

          <button
            type="button"
            onClick={() => refreshAll(token)}
            title="Refresh data"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-amber-300/30 bg-purple-500/15 hover:bg-purple-500/25 text-xs font-semibold text-white cursor-pointer transition shrink-0 shadow-sm"
          >
            <RefreshCw className={`h-3.5 w-3.5 text-amber-300 ${loading ? "animate-spin" : ""}`} />
            <span className="hidden sm:inline">Refresh</span>
          </button>
        </header>

        <main className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6">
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
          {tab === "automap" && <AutoMapPanel token={token} />}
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
    </div>
  );
}

function NavItem({
  active,
  onClick,
  icon,
  label,
  activeClass,
}: {
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
  activeClass: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex items-center justify-center lg:justify-start gap-2.5 px-3 py-2.5 rounded-xl text-xs sm:text-sm font-medium transition cursor-pointer ${
        active
          ? `${activeClass} text-white shadow-lg`
          : "text-slate-300 hover:text-white hover:bg-white/10"
      }`}
    >
      {icon}
      <span>{label}</span>
    </button>
  );
}
