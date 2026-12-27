"use client";

import { ArrowRight, Check } from "lucide-react";

interface LandingPageProps {
  onGetStarted: (mode: "register" | "login") => void;
}

const FEATURE_SECTIONS = [
  {
    id: "automapping",
    index: "01",
    title: "Catalog mapping across suppliers",
    summary:
      "Align B2B, B2C, and distributor item names with your canonical master catalog using token normalization and confidence scoring",
    src: "/sections/automap-3d.png",
    alt: "Item automapping workflow preview",
    cta: "Open item mapping",
  },
  {
    id: "invoice-reader",
    index: "02",
    title: "Invoice and stock statement scanning",
    summary:
      "Extract line items, pack sizes, MRP, GST, and opening-to-closing quantities from PDFs, scans, spreadsheets, and plain-text reports",
    src: "/sections/invoice-3d.png",
    alt: "Invoice scanning workflow preview",
    cta: "Open file scanner",
  },
  {
    id: "business-copilot",
    index: "03",
    title: "Exact answers from your own records",
    summary:
      "Check stock balance discrepancies, zero-stock alerts, store revenue totals, and order queues with deterministic tabular verification",
    src: "/sections/copilot-3d.png",
    alt: "Business Copilot answer view",
    cta: "Ask Business Copilot",
  },
];

const PREVIEW_ROWS = [
  { code: "ACITROM-05", name: "Acitrom 0.5mg tab", pack: "10's", open: 21, pur: 30, sale: 15, close: 36, match: "98%" },
  { code: "BILAGEST-20", name: "Bilagest 20 tab", pack: "10 tab", open: 10, pur: 10, sale: 6, close: 14, match: "96%" },
  { code: "DOLO-650", name: "Dolo 650mg tablet", pack: "15's", open: 100, pur: 50, sale: 120, close: 30, match: "99%" },
];

export function LandingPage({ onGetStarted }: LandingPageProps) {
  function scrollTo(id: string) {
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
  }

  return (
    <div className="min-h-screen bg-[#141415] text-[#ededed]">
      {/* Quiet Top Navigation */}
      <header className="sticky top-0 z-30 bg-[#0f0f10]/95 backdrop-blur-md border-b border-white/[0.08]">
        <div className="max-w-[1280px] mx-auto px-6 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <img
              src="/logo.png"
              alt="Business Copilot AI"
              className="h-7 w-7 rounded-md object-cover border border-white/[0.12]"
            />
            <span className="font-medium tracking-tight text-[15px] text-[#ededed]">
              Business Copilot AI
            </span>
          </div>

          <nav className="hidden md:flex items-center gap-6 text-[13px] text-[#a1a1a6]">
            <button type="button" onClick={() => scrollTo("automapping")} className="hover:text-[#ededed] transition-colors cursor-pointer">
              Item mapping
            </button>
            <button type="button" onClick={() => scrollTo("invoice-reader")} className="hover:text-[#ededed] transition-colors cursor-pointer">
              File scanner
            </button>
            <button type="button" onClick={() => scrollTo("business-copilot")} className="hover:text-[#ededed] transition-colors cursor-pointer">
              Copilot
            </button>
          </nav>

          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => onGetStarted("login")}
              className="text-[13px] text-[#a1a1a6] hover:text-[#ededed] transition-colors cursor-pointer"
            >
              Sign in
            </button>
            <button
              type="button"
              onClick={() => onGetStarted("register")}
              className="h-8 px-4 rounded-lg bg-[#ededed] text-[#141415] hover:bg-white text-[13px] font-medium transition-colors cursor-pointer active:scale-[0.98]"
            >
              Get started
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-[1280px] mx-auto px-6">
        {/* Asymmetric Hero with Real Product Preview */}
        <section className="pt-16 pb-20 lg:pt-24 lg:pb-28 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center animate-enter">
          <div className="lg:col-span-5 space-y-6">
            <h1 className="text-[40px] sm:text-[52px] font-medium tracking-[-0.03em] leading-[1.05] text-[#ededed]">
              Invoices scanned, SKUs mapped, stock balanced
            </h1>

            <p className="text-[16px] leading-[1.6] text-[#a1a1a6] max-w-[34rem]">
              Upload supplier invoices, stock statements, or spreadsheets. Business Copilot extracts every row, aligns vendor SKUs with your master catalog, and checks the math before you approve.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => onGetStarted("register")}
                className="inline-flex items-center gap-2 h-11 px-5 rounded-lg bg-[#ededed] text-[#141415] hover:bg-white text-[14px] font-medium transition-colors cursor-pointer active:scale-[0.98]"
              >
                Create workspace
                <ArrowRight className="h-4 w-4" strokeWidth={1.75} />
              </button>
              <button
                type="button"
                onClick={() => onGetStarted("login")}
                className="inline-flex items-center h-11 px-5 rounded-lg border border-white/[0.12] bg-[#19191b] hover:bg-[#232325] text-[#ededed] text-[14px] font-medium transition-colors cursor-pointer"
              >
                Sign in
              </button>
            </div>
          </div>

          {/* Real Product Moment: Ledger Inspection Preview */}
          <div className="lg:col-span-7">
            <div className="rounded-2xl bg-[#19191b] border border-white/[0.08] overflow-hidden">
              <div className="px-4 h-11 border-b border-white/[0.08] flex items-center justify-between text-[12px]">
                <div className="flex items-center gap-2 text-[#a1a1a6]">
                  <span className="h-2 w-2 rounded-full bg-[#e5a93c]" />
                  <span className="font-mono text-[#ededed]">abbott_respicare.pdf</span>
                </div>
                <span className="font-mono text-[#4cc38a] inline-flex items-center gap-1.5">
                  <Check className="h-3.5 w-3.5" strokeWidth={1.75} />
                  30 / 30 balanced
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-[13px] text-left">
                  <thead className="border-b border-white/[0.08] text-[12px] text-[#85858b]">
                    <tr>
                      <th className="py-2.5 px-4 font-normal">Item</th>
                      <th className="py-2.5 px-3 font-normal">Pack</th>
                      <th className="py-2.5 px-3 font-normal text-right">Open</th>
                      <th className="py-2.5 px-3 font-normal text-right">Pur</th>
                      <th className="py-2.5 px-3 font-normal text-right">Sale</th>
                      <th className="py-2.5 px-3 font-normal text-right">Close</th>
                      <th className="py-2.5 px-4 font-normal text-right">Match</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.06]">
                    {PREVIEW_ROWS.map((r) => (
                      <tr key={r.code} className="hover:bg-[#232325]/60 transition-colors">
                        <td className="py-3 px-4">
                          <div className="font-medium text-[#ededed]">{r.name}</div>
                          <div className="font-mono text-[11px] text-[#85858b]">{r.code}</div>
                        </td>
                        <td className="py-3 px-3 font-mono text-[12px] text-[#a1a1a6]">{r.pack}</td>
                        <td className="py-3 px-3 font-mono text-[12px] text-[#a1a1a6] text-right tabular-nums">{r.open}</td>
                        <td className="py-3 px-3 font-mono text-[12px] text-[#a1a1a6] text-right tabular-nums">{r.pur}</td>
                        <td className="py-3 px-3 font-mono text-[12px] text-[#a1a1a6] text-right tabular-nums">{r.sale}</td>
                        <td className="py-3 px-3 font-mono text-[12px] text-[#ededed] text-right tabular-nums font-medium">{r.close}</td>
                        <td className="py-3 px-4 font-mono text-[12px] text-[#e5a93c] text-right tabular-nums">{r.match}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="px-4 py-3 border-t border-white/[0.08] bg-[#141415] flex flex-wrap items-center justify-between gap-2 text-[12px] text-[#85858b]">
                <span>Exact ledger math verified via DuckDB</span>
                <span className="font-mono text-[#a1a1a6] tabular-nums">Closing total: 80</span>
              </div>
            </div>
          </div>
        </section>

        {/* Feature Walkthrough Sections */}
        <div className="pb-24 space-y-24 border-t border-white/[0.08] pt-20">
          {FEATURE_SECTIONS.map((sec) => (
            <section
              key={sec.id}
              id={sec.id}
              className="scroll-mt-20 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center"
            >
              <div className="lg:col-span-4 space-y-4">
                <span className="font-mono text-[12px] text-[#e5a93c] tabular-nums">{sec.index}</span>
                <h2 className="text-[28px] font-medium tracking-[-0.02em] leading-[1.2] text-[#ededed]">
                  {sec.title}
                </h2>
                <p className="text-[14px] leading-[1.6] text-[#a1a1a6]">{sec.summary}</p>
                <button
                  type="button"
                  onClick={() => onGetStarted("register")}
                  className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#ededed] hover:text-[#e5a93c] transition-colors cursor-pointer pt-1"
                >
                  {sec.cta}
                  <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
                </button>
              </div>

              <div className="lg:col-span-8">
                <div className="rounded-2xl overflow-hidden border border-white/[0.08] bg-[#0f0f10] p-3">
                  <img
                    src={sec.src}
                    alt={sec.alt}
                    className="w-full h-auto object-contain rounded-xl block"
                  />
                </div>
              </div>
            </section>
          ))}
        </div>
      </main>
    </div>
  );
}
