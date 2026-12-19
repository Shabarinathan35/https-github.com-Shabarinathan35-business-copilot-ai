"use client";

import { useCallback, useEffect, useState } from "react";
import { BarChart3, LogOut, Receipt, RefreshCw, Search, Sparkles, Terminal, Upload } from "lucide-react";
import { AuthCard } from "@/components/AuthCard";
import { AutoMapPanel } from "@/components/AutoMapPanel";
import { CopilotChat } from "@/components/CopilotChat";
import { DashboardView } from "@/components/DashboardView";
import { InvoicePanel } from "@/components/InvoicePanel";
import { UploadPanel } from "@/components/UploadPanel";
import {
  api,
  type ChatHistoryItem,
  type InventoryItem,
  type PendingOrder,
  type SalesDashboard,
} from "@/lib/api";

type Tab = "dashboard" | "automap" | "invoices" | "chat" | "upload";

export default function HomePage() {
  const [token, setToken] = useState<string | null>(null);
  const [email, setEmail] = useState<string | null>(null);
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
    return <AuthCard onSuccess={handleAuthSuccess} />;
  }

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-[#F8FAFC]">
      {/* Left Navigation Rail */}
      <aside className="lg:w-64 bg-gradient-to-b from-[#020617] via-[#0F172A] to-[#0B1120] text-white shrink-0 flex flex-col justify-between border-b lg:border-b-0 lg:border-r border-slate-800">
        <div className="p-4 sm:p-5">
          <div className="flex items-center justify-between lg:justify-start gap-2.5">
            <div className="flex items-center gap-2.5">
              <span className="h-2.5 w-2.5 rounded-full bg-cyan-400 shadow-[0_0_12px_rgba(34,211,238,0.8)]" />
              <span className="font-bold tracking-tight text-sm sm:text-base">Business Copilot AI</span>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className="lg:hidden inline-flex items-center gap-1 text-xs text-slate-300 hover:text-white cursor-pointer"
            >
              <LogOut className="h-4 w-4" /> Sign Out
            </button>
          </div>

          <nav className="mt-5 grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-1 gap-1.5">
            <NavItem
              active={tab === "dashboard"}
              onClick={() => setTab("dashboard")}
              icon={<BarChart3 className="h-4 w-4" />}
              label="3D Overview"
            />
            <NavItem
              active={tab === "automap"}
              onClick={() => setTab("automap")}
              icon={<Sparkles className="h-4 w-4" />}
              label="AI Automapping"
            />
            <NavItem
              active={tab === "invoices"}
              onClick={() => setTab("invoices")}
              icon={<Receipt className="h-4 w-4" />}
              label="Invoice AI"
            />
            <NavItem
              active={tab === "chat"}
              onClick={() => setTab("chat")}
              icon={<Terminal className="h-4 w-4" />}
              label="SQL Copilot"
            />
            <NavItem
              active={tab === "upload"}
              onClick={() => setTab("upload")}
              icon={<Upload className="h-4 w-4" />}
              label="Data Upload"
            />
          </nav>
        </div>

        <div className="hidden lg:block p-5 border-t border-slate-800/80 space-y-3">
          {email && (
            <div className="text-xs">
              <p className="text-slate-400">Signed in as</p>
              <p className="text-slate-200 font-medium truncate mt-0.5">{email}</p>
            </div>
          )}
          <button
            type="button"
            onClick={handleLogout}
            className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-xl border border-slate-700 text-xs font-medium text-slate-200 hover:bg-slate-800 transition cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" /> Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-10 bg-white/90 backdrop-blur-md border-b border-slate-200 px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <form onSubmit={handleQuickAsk} className="flex-1 max-w-xl relative">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={quickPrompt}
              onChange={(e) => setQuickPrompt(e.target.value)}
              placeholder="Ask SQL Copilot (e.g. total sales by store) and press Enter..."
              className="w-full pl-9 pr-3 py-1.5 text-xs sm:text-sm border border-slate-300 rounded-xl bg-slate-50 focus:bg-white focus:border-blue-600 focus:outline-none transition"
            />
          </form>

          <button
            type="button"
            onClick={() => refreshAll(token)}
            title="Refresh ledger"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer transition shrink-0"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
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
}: {
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex items-center justify-center lg:justify-start gap-2.5 px-3 py-2.5 rounded-xl text-xs sm:text-sm font-medium transition cursor-pointer ${
        active
          ? "bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-md shadow-blue-600/30"
          : "text-slate-300 hover:text-white hover:bg-slate-800/80"
      }`}
    >
      {icon}
      <span>{label}</span>
    </button>
  );
}
