"use client";

import { useCallback, useEffect, useState } from "react";
import { BarChart3, LogOut, MessageSquareText, RefreshCw, Sparkles, Upload } from "lucide-react";
import { AuthCard } from "@/components/AuthCard";
import { CopilotChat } from "@/components/CopilotChat";
import { DashboardView } from "@/components/DashboardView";
import { UploadPanel } from "@/components/UploadPanel";
import {
  api,
  type ChatHistoryItem,
  type InventoryItem,
  type PendingOrder,
  type SalesDashboard,
} from "@/lib/api";

type Tab = "dashboard" | "chat" | "upload";

export default function HomePage() {
  const [token, setToken] = useState<string | null>(null);
  const [email, setEmail] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>("dashboard");
  const [loading, setLoading] = useState(false);
  const [sales, setSales] = useState<SalesDashboard | null>(null);
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [pending, setPending] = useState<PendingOrder[]>([]);
  const [history, setHistory] = useState<ChatHistoryItem[]>([]);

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

  if (!token) {
    return <AuthCard onSuccess={handleAuthSuccess} />;
  }

  return (
    <div className="min-h-screen flex flex-col">
      <header className="sticky top-0 z-20 bg-white border-b border-slate-200">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-lg bg-indigo-600 text-white flex items-center justify-center">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <span className="font-bold text-slate-900 text-sm sm:text-base">Business Copilot AI</span>
              {email && <p className="text-[11px] text-slate-500">{email}</p>}
            </div>
          </div>

          <nav className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl">
            <TabButton
              active={tab === "dashboard"}
              onClick={() => setTab("dashboard")}
              icon={<BarChart3 className="h-4 w-4" />}
              label="Dashboard"
            />
            <TabButton
              active={tab === "chat"}
              onClick={() => setTab("chat")}
              icon={<MessageSquareText className="h-4 w-4" />}
              label="AI Copilot"
            />
            <TabButton
              active={tab === "upload"}
              onClick={() => setTab("upload")}
              icon={<Upload className="h-4 w-4" />}
              label="Upload Data"
            />
          </nav>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => refreshAll(token)}
              title="Refresh data"
              className="p-2 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-slate-600 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
            >
              <LogOut className="h-4 w-4" />
              <span className="hidden sm:inline">Sign Out</span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6">
        {tab === "dashboard" && (
          <DashboardView sales={sales} inventory={inventory} pending={pending} loading={loading} />
        )}
        {tab === "chat" && (
          <CopilotChat token={token} history={history} onNewMessage={() => refreshAll(token)} />
        )}
        {tab === "upload" && <UploadPanel token={token} onUploaded={() => refreshAll(token)} />}
      </main>
    </div>
  );
}

function TabButton({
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
      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${
        active ? "bg-white text-indigo-600 shadow-sm" : "text-slate-600 hover:text-slate-900"
      }`}
    >
      {icon}
      <span className="hidden sm:inline">{label}</span>
    </button>
  );
}
