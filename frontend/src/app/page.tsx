"use client";

import { useCallback, useEffect, useState } from "react";
import {
  BarChart3,
  FileSearch,
  Layers,
  LogOut,
  MessageSquareText,
  Plus,
  Receipt,
  RefreshCw,
  Search,
  ShieldCheck,
  Table2,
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
    <div className="min-h-screen flex flex-col bg-[#141415] text-[#ededed]">
      {/* Primary Top Bar */}
      <header className="sticky top-0 z-30 bg-[#0f0f10]/95 backdrop-blur-md border-b border-white/[0.08]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => setTab("scanner")}
            className="flex items-center gap-2.5 shrink-0 cursor-pointer"
          >
            <img
              src="/logo.png"
              alt="Business Copilot AI"
              className="h-7 w-7 rounded-md object-cover border border-white/[0.12]"
            />
            <span className="font-medium tracking-tight text-[15px] text-[#ededed] leading-none">
              Business Copilot AI
            </span>
          </button>

          <nav className="hidden md:flex items-center gap-1" aria-label="Primary workflow">
            <StepTab
              active={tab === "scanner"}
              onClick={() => setTab("scanner")}
              label="File scanner"
              index="01"
              icon={<FileSearch className="h-4 w-4" strokeWidth={1.5} />}
            />
            <StepTab
              active={tab === "automap"}
              onClick={() => setTab("automap")}
              label="Item mapping"
              index="02"
              icon={<Layers className="h-4 w-4" strokeWidth={1.5} />}
            />
            <StepTab
              active={tab === "chat"}
              onClick={() => setTab("chat")}
              label="Copilot answer"
              index="03"
              icon={<MessageSquareText className="h-4 w-4" strokeWidth={1.5} />}
            />
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                setTab("scanner");
                setUploadTrigger((n) => n + 1);
              }}
              className="hidden sm:inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-[#ededed] text-[#141415] hover:bg-white text-[13px] font-medium transition-colors cursor-pointer active:scale-[0.98]"
            >
              <Plus className="h-4 w-4" strokeWidth={1.75} />
              Upload file
            </button>
            <button
              type="button"
              onClick={() => refreshAll(token)}
              title="Refresh data"
              className="inline-flex items-center justify-center h-8 w-8 rounded-lg border border-white/[0.08] bg-[#19191b] hover:bg-[#232325] text-[#a1a1a6] hover:text-[#ededed] transition-colors cursor-pointer"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} strokeWidth={1.5} />
            </button>
            <button
              type="button"
              onClick={handleLogout}
              title={email ? `Sign out (${email})` : "Sign out"}
              className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-white/[0.08] bg-[#19191b] hover:bg-[#232325] text-[13px] font-normal text-[#a1a1a6] hover:text-[#ededed] transition-colors cursor-pointer"
            >
              <LogOut className="h-4 w-4" strokeWidth={1.5} />
              <span className="hidden xl:inline">Sign out</span>
            </button>
          </div>
        </div>

        {/* Secondary Navigation Strip */}
        <div className="border-t border-white/[0.06] bg-[#141415]">
          <div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-10 flex items-center justify-between gap-4 overflow-x-auto">
            <div className="flex items-center gap-1 shrink-0">
              <MiniTab active={tab === "scanner"} onClick={() => setTab("scanner")} icon={<FileSearch className="h-3.5 w-3.5" strokeWidth={1.5} />} label="Scanner" className="md:hidden" />
              <MiniTab active={tab === "automap"} onClick={() => setTab("automap")} icon={<Layers className="h-3.5 w-3.5" strokeWidth={1.5} />} label="Mapping" className="md:hidden" />
              <MiniTab active={tab === "chat"} onClick={() => setTab("chat")} icon={<MessageSquareText className="h-3.5 w-3.5" strokeWidth={1.5} />} label="Copilot" className="md:hidden" />
              <MiniTab active={tab === "dashboard"} onClick={() => setTab("dashboard")} icon={<BarChart3 className="h-3.5 w-3.5" strokeWidth={1.5} />} label="Overview" />
              <MiniTab active={tab === "extractor"} onClick={() => setTab("extractor")} icon={<Table2 className="h-3.5 w-3.5" strokeWidth={1.5} />} label="Extractor" />
              <MiniTab active={tab === "invoices"} onClick={() => setTab("invoices")} icon={<Receipt className="h-3.5 w-3.5" strokeWidth={1.5} />} label="Invoices" />
              <MiniTab active={tab === "upload"} onClick={() => setTab("upload")} icon={<Upload className="h-3.5 w-3.5" strokeWidth={1.5} />} label="Data upload" />
              <MiniTab active={tab === "admin"} onClick={() => setTab("admin")} icon={<ShieldCheck className="h-3.5 w-3.5" strokeWidth={1.5} />} label="Admin catalog" />
            </div>

            <form onSubmit={handleQuickAsk} className="hidden lg:flex items-center relative w-64">
              <Search className="h-3.5 w-3.5 text-[#85858b] absolute left-2.5 pointer-events-none" strokeWidth={1.5} />
              <input
                type="text"
                value={quickPrompt}
                onChange={(e) => setQuickPrompt(e.target.value)}
                placeholder="Ask about sales or stock"
                className="w-full h-7 pl-8 pr-2.5 text-[12px] border border-white/[0.08] rounded-md bg-[#19191b] text-[#ededed] placeholder:text-[#85858b] focus:border-[#e5a93c]/60 focus:outline-none transition-colors"
              />
            </form>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 py-6 animate-enter">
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
  index,
  icon,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
  index: string;
  icon: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`relative inline-flex items-center gap-2 h-9 px-3 rounded-lg text-[13px] font-medium transition-colors cursor-pointer ${
        active
          ? "bg-[#232325] text-[#ededed]"
          : "text-[#a1a1a6] hover:text-[#ededed] hover:bg-[#19191b]"
      }`}
    >
      <span className="font-mono text-[11px] text-[#85858b] tabular-nums">{index}</span>
      <span className={active ? "text-[#ededed]" : "text-[#85858b]"}>{icon}</span>
      <span>{label}</span>
      {active && (
        <span className="absolute -bottom-[10px] inset-x-3 h-[2px] rounded-full bg-[#e5a93c]" />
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
      className={`inline-flex items-center gap-1.5 h-7 px-2.5 rounded-md text-[12px] font-medium transition-colors cursor-pointer ${className} ${
        active
          ? "bg-[#232325] text-[#ededed]"
          : "text-[#85858b] hover:text-[#ededed] hover:bg-[#19191b]"
      }`}
    >
      {icon}
      <span>{label}</span>
    </button>
  );
}
