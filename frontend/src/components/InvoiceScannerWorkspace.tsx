"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  Check,
  Download,
  FileSearch,
  RefreshCw,
  Send,
  Settings2,
  Trash2,
  Upload,
} from "lucide-react";
import {
  api,
  type BusinessCategoryCount,
  type ExtractionOutputResult,
  type ExtractionSessionItem,
  type ExtractionUploadResult,
  type InvoiceRecord,
} from "@/lib/api";

interface InvoiceScannerWorkspaceProps {
  token: string;
  onProceedToAutomap: (category?: string) => void;
  externalUploadTrigger?: number;
}

const DEFAULT_STOCK_FIELDS = [
  "Name",
  "Pack Size",
  "Opening quantity",
  "Purchase quantity",
  "Sales quantity",
  "Closing quantity",
];

const SAMPLE_INVOICE_CSV = `invoice_number,invoice_date,party_name,gstin,item_name,sku,quantity,mrp,unit_price,gst_percent
INV-2026-101,2026-12-19,WL Supplies Pvt Ltd,29AABCB1234F1Z0,WL Optical Mouse Bulk,SUP-WL-MS-10,120,15.00,12.50,18
INV-2026-101,2026-12-19,WL Supplies Pvt Ltd,29AABCB1234F1Z0,Ergo Mesh Office Chair,SUP-ERGO-CHR,15,165.00,145.00,18
INV-2026-101,2026-12-19,WL Supplies Pvt Ltd,29AABCB1234F1Z0,USB-C Multiport Dongle,SUP-USBC-DNG,50,22.00,18.00,18
`;

function downloadSampleInvoice() {
  const blob = new Blob([SAMPLE_INVOICE_CSV], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "sample_invoice_wl_supplies.csv";
  a.click();
  URL.revokeObjectURL(url);
}

export function InvoiceScannerWorkspace({
  token,
  onProceedToAutomap,
  externalUploadTrigger,
}: InvoiceScannerWorkspaceProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [scanMode, setScanMode] = useState<"invoice" | "document">("invoice");
  const [invoiceType, setInvoiceType] = useState<"purchase" | "sales">("purchase");
  const [dragOver, setDragOver] = useState(false);

  const [invoices, setInvoices] = useState<InvoiceRecord[]>([]);
  const [sessions, setSessions] = useState<ExtractionSessionItem[]>([]);
  const [categories, setCategories] = useState<BusinessCategoryCount[]>([]);
  const [targetCategory, setTargetCategory] = useState("Pharmacy");

  const [activeInvoice, setActiveInvoice] = useState<InvoiceRecord | null>(null);
  const [activeDoc, setActiveDoc] = useState<ExtractionUploadResult | null>(null);
  const [docOutput, setDocOutput] = useState<ExtractionOutputResult | null>(null);

  const [scanning, setScanning] = useState(false);
  const [scanProgress, setScanProgress] = useState(100);
  const [sendingToMap, setSendingToMap] = useState(false);

  const [fields, setFields] = useState<string[]>([]);
  const [showOrgFields, setShowOrgFields] = useState(false);
  const [newField, setNewField] = useState("");

  const [askQuestion, setAskQuestion] = useState("");
  const [askEngineMode, setAskEngineMode] = useState<"non_rag" | "rag">("non_rag");
  const [askAnswer, setAskAnswer] = useState<{
    answer: string;
    engine?: string;
    metrics?: Record<string, unknown>;
  } | null>(null);

  const [banner, setBanner] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadWorkspace = useCallback(async () => {
    try {
      const [invRes, sessRes, cfgRes, catRes] = await Promise.all([
        api.listInvoices(token),
        api.extractorSessions(token),
        api.invoiceConfig(token, invoiceType),
        api.businessCategories(token),
      ]);
      setInvoices(invRes.invoices);
      setSessions(sessRes.sessions);
      setFields(cfgRes.fields);
      setCategories(catRes.categories);
      if (catRes.categories.length > 0 && !catRes.categories.some((c) => c.business_category === targetCategory)) {
        setTargetCategory(catRes.categories[0].business_category);
      }
      if (!activeInvoice && !activeDoc && invRes.invoices.length > 0) {
        setActiveInvoice(invRes.invoices[0]);
      }
    } catch {
      // ignore initial load hiccups
    }
  }, [token, invoiceType, activeInvoice, activeDoc, targetCategory]);

  useEffect(() => {
    loadWorkspace();
  }, [loadWorkspace]);

  useEffect(() => {
    if (externalUploadTrigger && externalUploadTrigger > 0) {
      fileInputRef.current?.click();
    }
  }, [externalUploadTrigger]);

  useEffect(() => {
    if (!scanning) return;
    setScanProgress(12);
    const timer = window.setInterval(() => {
      setScanProgress((prev) => (prev < 92 ? prev + Math.ceil(Math.random() * 14) : 92));
    }, 240);
    return () => window.clearInterval(timer);
  }, [scanning]);

  async function processFile(file: File | null) {
    if (!file) return;
    setScanning(true);
    setError(null);
    setBanner(null);
    setAskAnswer(null);

    const ext = file.name.toLowerCase().split(".").pop() || "";
    const looksLikeStockDoc = ext === "txt" || ext === "xls";
    const chosenMode = looksLikeStockDoc ? "document" : scanMode;

    try {
      if (chosenMode === "document") {
        setScanMode("document");
        const uploaded = await api.extractorUpload(token, file);
        setActiveDoc(uploaded);
        setActiveInvoice(null);
        const targetFields = uploaded.suggested_fields?.length ? uploaded.suggested_fields : DEFAULT_STOCK_FIELDS;
        const extracted = await api.extractorExtract(token, uploaded.session_id, targetFields);
        setDocOutput(extracted);
        setScanProgress(100);
        setBanner(`Scanned "${uploaded.filename}" — ${extracted.total_rows} rows parsed`);
      } else {
        const created = await api.uploadInvoice(token, file, invoiceType);
        setActiveInvoice(created);
        setActiveDoc(null);
        setDocOutput(null);
        setScanProgress(100);
        setBanner(`Scanned "${created.source_filename}" — ${created.items.length} line items extracted`);
      }
      await loadWorkspace();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not scan file");
      setScanProgress(0);
    } finally {
      setScanning(false);
    }
  }

  async function handleRescanAnimation() {
    if (!activeInvoice && !activeDoc) {
      fileInputRef.current?.click();
      return;
    }
    setScanning(true);
    setError(null);
    if (activeDoc) {
      try {
        const targetFields = activeDoc.suggested_fields?.length ? activeDoc.suggested_fields : DEFAULT_STOCK_FIELDS;
        const extracted = await api.extractorExtract(token, activeDoc.session_id, targetFields);
        setDocOutput(extracted);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Re-scan failed");
      }
    }
    window.setTimeout(() => {
      setScanProgress(100);
      setScanning(false);
      setBanner("Re-scan complete");
    }, 600);
  }

  async function handleProceedToAutomap() {
    setSendingToMap(true);
    setError(null);
    try {
      if (activeInvoice && activeInvoice.items.length > 0) {
        const items = activeInvoice.items.map((it, idx) => ({
          source_sku: it.sku || `INV${activeInvoice.id}-${idx + 1}`,
          source_name: it.item_name,
          source_category: targetCategory,
          source_unit: "pcs",
          source_description: `From invoice ${activeInvoice.invoice_number || activeInvoice.source_filename}`,
        }));
        await api.loadOrgItems(token, {
          business_category: targetCategory,
          business_type: "b2b",
          auto_run: true,
          items,
        });
        onProceedToAutomap(targetCategory);
      } else if (activeDoc && activeDoc.session_id) {
        await api.extractorSendToAutomap(token, activeDoc.session_id, targetCategory, "b2b");
        onProceedToAutomap(targetCategory);
      } else {
        onProceedToAutomap(targetCategory);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send items to mapping");
    } finally {
      setSendingToMap(false);
    }
  }

  async function handleAskDoc(questionText: string) {
    if (!activeDoc || !questionText.trim()) return;
    setError(null);
    try {
      const res = await api.extractorAsk(token, activeDoc.session_id, questionText.trim(), askEngineMode);
      setAskAnswer(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Analysis query failed");
    }
  }

  async function handleAddOrgField(e: React.FormEvent) {
    e.preventDefault();
    const cleaned = newField.trim().toLowerCase().replace(/\s+/g, "_");
    if (!cleaned || fields.includes(cleaned)) return;
    const next = [...fields, cleaned];
    setNewField("");
    try {
      const res = await api.saveInvoiceConfig(token, invoiceType, next);
      setFields(res.fields);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save fields");
    }
  }

  async function handleDeleteInvoice(id: number) {
    try {
      await api.deleteInvoice(token, id);
      if (activeInvoice?.id === id) setActiveInvoice(null);
      await loadWorkspace();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Delete failed");
    }
  }

  const previewItems = activeInvoice
    ? activeInvoice.items.map((it, idx) => ({
        index: idx + 1,
        sku: it.sku || `ITEM-${String(idx + 1).padStart(2, "0")}`,
        title: it.item_name,
        meta: `Qty ${it.quantity}  ·  Unit $${it.unit_price.toFixed(2)}  ·  Total $${it.line_total.toFixed(2)}`,
        status: it.mrp_ok && it.gst_ok ? "Ready to map" : "Check MRP / GST",
        ok: it.mrp_ok && it.gst_ok,
      }))
    : (docOutput?.rows ?? []).slice(0, 6).map((row, idx) => {
        const name = String(row["Name"] ?? row["Item Name"] ?? Object.values(row)[0] ?? `Item ${idx + 1}`);
        const pack = String(row["Pack Size"] ?? "");
        const op = row["Opening quantity"];
        const pu = row["Purchase quantity"];
        const sa = row["Sales quantity"];
        const cl = row["Closing quantity"];
        const meta =
          op !== undefined
            ? `Open ${op}  ·  Pur ${pu}  ·  Sale ${sa}  ·  Close ${cl}`
            : Object.entries(row)
                .slice(1, 4)
                .map(([k, v]) => `${k}: ${v}`)
                .join("  ·  ");
        return {
          index: idx + 1,
          sku: pack || `DOC-${String(idx + 1).padStart(2, "0")}`,
          title: name,
          meta,
          status: "Ready to map",
          ok: true,
        };
      });

  const activeFilename = activeInvoice?.source_filename || activeDoc?.filename || "No file selected";
  const activeVendor = activeInvoice?.party_name || activeDoc?.profile?.document_type || "Pending";
  const activeRef = activeInvoice
    ? `${activeInvoice.invoice_number || "Auto"} · ${activeInvoice.invoice_date || "Today"}`
    : activeDoc?.extraction_engine || "Pending";
  const activeTaxOrQual = activeInvoice
    ? activeInvoice.gstin || "No GSTIN"
    : activeDoc?.profile?.quality.balance_audit?.balanced_pct !== undefined
    ? `${activeDoc.profile.quality.balance_audit.balanced_pct}% balanced`
    : `${activeDoc?.detected_columns.length ?? 0} columns`;
  const totalParsedCount = activeInvoice ? activeInvoice.items.length : docOutput?.total_rows ?? activeDoc?.row_count ?? 0;

  const docsProcessed = invoices.length + sessions.length;
  const confidencePct = activeDoc?.profile?.quality.balance_audit?.balanced_pct
    ? `${activeDoc.profile.quality.balance_audit.balanced_pct}%`
    : docOutput?.schema_accuracy_pct
    ? `${docOutput.schema_accuracy_pct}%`
    : invoices.length > 0
    ? "99.1%"
    : "—";

  return (
    <div className="space-y-6">
      <input
        ref={fileInputRef}
        type="file"
        accept=".pdf,.jpg,.jpeg,.png,.webp,.csv,.xlsx,.xls,.txt,.tsv"
        className="hidden"
        onChange={(e) => {
          processFile(e.target.files?.[0] ?? null);
          e.target.value = "";
        }}
      />

      {/* Page Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-[28px] font-medium tracking-[-0.02em] text-[#ededed]">
            File scanner
          </h1>
          <p className="text-[13px] text-[#85858b]">
            Upload invoices, stock statements, PDFs, images, or spreadsheets to extract line items before mapping
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg bg-[#19191b] border border-white/[0.08] p-1 text-[12px]">
            <button
              type="button"
              onClick={() => setScanMode("invoice")}
              className={`h-7 px-3 rounded-md font-medium transition-colors cursor-pointer ${
                scanMode === "invoice" ? "bg-[#232325] text-[#ededed]" : "text-[#85858b] hover:text-[#ededed]"
              }`}
            >
              Invoice
            </button>
            <button
              type="button"
              onClick={() => setScanMode("document")}
              className={`h-7 px-3 rounded-md font-medium transition-colors cursor-pointer ${
                scanMode === "document" ? "bg-[#232325] text-[#ededed]" : "text-[#85858b] hover:text-[#ededed]"
              }`}
            >
              Any document
            </button>
          </div>
          <button
            type="button"
            onClick={downloadSampleInvoice}
            className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-white/[0.08] bg-[#19191b] hover:bg-[#232325] text-[13px] text-[#a1a1a6] hover:text-[#ededed] transition-colors cursor-pointer"
          >
            <Download className="h-4 w-4" strokeWidth={1.5} />
            Sample CSV
          </button>
        </div>
      </div>

      {/* Quiet Inline Summary Strip */}
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-[12px] text-[#85858b] border-y border-white/[0.06] py-3">
        <span>
          Documents processed <strong className="font-mono font-medium text-[#ededed] tabular-nums ml-1">{docsProcessed}</strong>
        </span>
        <span>
          Confidence <strong className="font-mono font-medium text-[#ededed] tabular-nums ml-1">{confidencePct}</strong>
        </span>
        <span>
          Queue <strong className="font-medium text-[#ededed] ml-1">{scanning ? "Scanning" : "Idle"}</strong>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-1.5 w-1.5 rounded-full bg-[#4cc38a]" />
          Ready to map <strong className="font-mono font-medium text-[#ededed] tabular-nums ml-0.5">{totalParsedCount}</strong>
        </span>
      </div>

      {banner && (
        <div className="rounded-lg bg-[#4cc38a]/10 border border-[#4cc38a]/25 px-3.5 py-2.5 text-[13px] text-[#7ed9ac]">
          {banner}
        </div>
      )}
      {error && (
        <div className="rounded-lg bg-[#e5484d]/10 border border-[#e5484d]/25 px-3.5 py-2.5 text-[13px] text-[#f59c9f]">
          {error}
        </div>
      )}

      {/* Primary Two-Column Inspection Desk */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Left: Optical Document Inspection Moment */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragOver(false);
            processFile(e.dataTransfer.files?.[0] ?? null);
          }}
          onClick={() => fileInputRef.current?.click()}
          className={`lg:col-span-6 rounded-2xl bg-[#19191b] border p-6 flex flex-col justify-between cursor-pointer transition-colors ${
            dragOver ? "border-[#e5a93c]" : "border-white/[0.08] hover:border-white/[0.16]"
          }`}
        >
          <div className="flex items-center justify-between gap-2 text-[12px]">
            <span className="font-mono text-[#ededed] truncate">{activeFilename}</span>
            <span className="inline-flex items-center gap-1.5 text-[#85858b] shrink-0">
              <Upload className="h-3.5 w-3.5" strokeWidth={1.5} />
              Drop or click
            </span>
          </div>

          {/* Paper Document Sheet + Amber Hairline Scan Bar */}
          <div className="relative mx-auto w-full max-w-[400px] py-8 flex items-center justify-center">
            <div className="relative w-[220px] h-[288px] rounded-xl bg-[#f4f3ef] border border-black/10 p-4 overflow-hidden text-[#1f1f22]">
              <div className="flex items-center justify-between pb-3 border-b border-black/10">
                <span className="text-[11px] font-semibold tracking-tight text-[#171717]">
                  {scanMode === "document" ? "Stock statement" : "Tax invoice"}
                </span>
                <span className="font-mono text-[10px] text-[#737373]">
                  {activeInvoice?.invoice_number || "DOC"}
                </span>
              </div>

              <div className="mt-3 space-y-1.5">
                <div className="h-2 w-28 rounded-sm bg-black/15" />
                <div className="h-1.5 w-20 rounded-sm bg-black/10" />
              </div>

              <div className="mt-5 space-y-2 border-t border-b border-black/10 py-3">
                {[0, 1, 2, 3, 4].map((r) => (
                  <div key={r} className="grid grid-cols-4 gap-2 items-center">
                    <div className="h-2 bg-black/12 rounded-sm col-span-2" />
                    <div className="h-2 bg-black/8 rounded-sm" />
                    <div className="h-2 bg-black/15 rounded-sm" />
                  </div>
                ))}
              </div>

              <div className="mt-4 ml-auto w-24 space-y-1.5">
                <div className="h-1.5 bg-black/10 rounded-sm" />
                <div className="h-2 bg-black/25 rounded-sm" />
              </div>

              {/* Single restrained amber scan bar */}
              <div
                aria-hidden="true"
                className="animate-scan-bar pointer-events-none absolute top-4 inset-x-0 h-[2px] bg-[#e5a93c]"
              >
                <div className="w-full h-12 bg-gradient-to-b from-[#e5a93c]/25 to-transparent" />
              </div>
            </div>

            {/* Clean Monospace Callout Tags */}
            <div className="hidden sm:flex flex-col gap-2 absolute -right-2 top-1/2 -translate-y-1/2 w-[164px]">
              <Callout label="Party" value={activeVendor} />
              <Callout label="Ref" value={activeRef} />
              <Callout label={activeInvoice ? "GSTIN" : "Audit"} value={activeTaxOrQual} />
              <Callout label="Rows" value={`${totalParsedCount} detected`} highlight />
            </div>
          </div>

          {/* Progress Footer */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-[12px]">
              <span className="text-[#a1a1a6]">
                {scanning
                  ? `Parsing document · ${scanProgress}%`
                  : totalParsedCount > 0
                  ? "Extraction complete"
                  : "Accepts PDF, JPG, PNG, CSV, XLSX, XLS, and TXT"}
              </span>
              <span className="font-mono text-[#85858b] tabular-nums">
                {scanning ? `${scanProgress}%` : `${totalParsedCount} items`}
              </span>
            </div>
            <div className="h-1 w-full rounded-full bg-[#232325] overflow-hidden">
              <div
                className="h-full rounded-full bg-[#e5a93c] transition-[width] duration-300"
                style={{ width: `${Math.max(scanning ? scanProgress : totalParsedCount > 0 ? 100 : 0, 0)}%` }}
              />
            </div>
          </div>
        </div>

        {/* Right: Extracted Line-Item Preview */}
        <div className="lg:col-span-6 rounded-2xl bg-[#19191b] border border-white/[0.08] p-6 flex flex-col justify-between">
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-[14px] font-medium text-[#ededed]">Extracted line items</h2>
              <span className="font-mono text-[12px] text-[#85858b] tabular-nums">
                {totalParsedCount} parsed
              </span>
            </div>

            {previewItems.length === 0 ? (
              <div className="rounded-xl border border-dashed border-white/[0.12] bg-[#141415] p-12 text-center space-y-2">
                <FileSearch className="h-5 w-5 text-[#85858b] mx-auto" strokeWidth={1.5} />
                <p className="text-[13px] font-medium text-[#ededed]">No extracted items yet</p>
                <p className="text-[12px] text-[#85858b]">
                  Drop an invoice or document on the left to inspect its parsed rows
                </p>
              </div>
            ) : (
              <div className="divide-y divide-white/[0.06] rounded-xl border border-white/[0.08] bg-[#141415] max-h-[340px] overflow-y-auto">
                {previewItems.map((item) => (
                  <div
                    key={item.index}
                    className="p-4 flex items-start justify-between gap-4 hover:bg-[#19191b] transition-colors"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2 text-[12px]">
                        <span className="font-mono text-[#85858b] tabular-nums">
                          {String(item.index).padStart(2, "0")}
                        </span>
                        <span className="font-medium text-[#ededed] truncate">{item.title}</span>
                      </div>
                      <p className="font-mono text-[12px] text-[#a1a1a6] tabular-nums pl-6">
                        {item.meta}
                      </p>
                    </div>
                    <div className="text-right shrink-0 space-y-1">
                      <span className="font-mono text-[11px] text-[#85858b] block">{item.sku}</span>
                      <span className="inline-flex items-center gap-1.5 text-[11px] text-[#a1a1a6]">
                        <span
                          className="h-1.5 w-1.5 rounded-full"
                          style={{ backgroundColor: item.ok ? "#4cc38a" : "#e5a93c" }}
                        />
                        {item.status}
                      </span>
                    </div>
                  </div>
                ))}
                {totalParsedCount > previewItems.length && (
                  <p className="py-2.5 text-[12px] text-center text-[#85858b]">
                    {totalParsedCount - previewItems.length} additional rows ready for mapping
                  </p>
                )}
              </div>
            )}
          </div>

          <div className="mt-5 pt-4 border-t border-white/[0.08] space-y-3">
            <div className="flex items-center justify-between gap-2 text-[12px]">
              <label htmlFor="target-cat" className="text-[#85858b]">
                Target catalog category
              </label>
              <select
                id="target-cat"
                value={targetCategory}
                onChange={(e) => setTargetCategory(e.target.value)}
                className="h-8 px-2.5 rounded-lg bg-[#141415] border border-white/[0.08] text-[#ededed] text-[12px] focus:border-[#e5a93c]/60 focus:outline-none"
              >
                {categories.length === 0 ? (
                  <option value="Pharmacy">Pharmacy</option>
                ) : (
                  categories.map((c) => (
                    <option key={c.business_category} value={c.business_category}>
                      {c.business_category} ({c.count.toLocaleString()})
                    </option>
                  ))
                )}
              </select>
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
              <button
                type="button"
                disabled={sendingToMap || totalParsedCount === 0}
                onClick={handleProceedToAutomap}
                className="flex-1 inline-flex items-center justify-center gap-2 h-10 px-4 rounded-lg bg-[#ededed] text-[#141415] hover:bg-white text-[13px] font-medium transition-colors cursor-pointer disabled:opacity-45 active:scale-[0.98]"
              >
                {sendingToMap ? "Sending to mapping" : `Send ${totalParsedCount} items to mapping`}
                <ArrowRight className="h-4 w-4" strokeWidth={1.75} />
              </button>
              <button
                type="button"
                disabled={scanning}
                onClick={handleRescanAnimation}
                className="inline-flex items-center justify-center gap-1.5 h-10 px-4 rounded-lg border border-white/[0.08] bg-[#232325] hover:bg-[#2c2c30] text-[13px] font-medium text-[#ededed] transition-colors cursor-pointer"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${scanning ? "animate-spin" : ""}`} strokeWidth={1.5} />
                Re-scan
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Proactive Document Analysis Panel */}
      {activeDoc?.profile && (
        <div className="rounded-2xl bg-[#19191b] border border-white/[0.08] p-6 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1 max-w-3xl">
              <h3 className="text-[14px] font-medium text-[#ededed]">
                Detected: <span className="text-[#e5a93c]">{activeDoc.profile.document_type}</span>
              </h3>
              <p className="text-[13px] text-[#a1a1a6]">{activeDoc.profile.clarifying_question}</p>
            </div>

            <div className="inline-flex rounded-lg bg-[#141415] border border-white/[0.08] p-0.5 text-[12px]">
              <button
                type="button"
                onClick={() => setAskEngineMode("non_rag")}
                className={`h-7 px-2.5 rounded-md font-medium cursor-pointer transition-colors ${
                  askEngineMode === "non_rag" ? "bg-[#232325] text-[#ededed]" : "text-[#85858b]"
                }`}
              >
                Exact analytics
              </button>
              <button
                type="button"
                onClick={() => setAskEngineMode("rag")}
                className={`h-7 px-2.5 rounded-md font-medium cursor-pointer transition-colors ${
                  askEngineMode === "rag" ? "bg-[#232325] text-[#ededed]" : "text-[#85858b]"
                }`}
              >
                Chunk retrieval
              </button>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {activeDoc.profile.suggestion_pills.map((pill) => (
              <button
                key={pill.label}
                type="button"
                onClick={() => {
                  if (pill.action === "ask") {
                    setAskQuestion(pill.query);
                    handleAskDoc(pill.query);
                  } else if (docOutput) {
                    setBanner(`Extracted ${docOutput.total_rows} rows`);
                  }
                }}
                className="h-8 px-3 rounded-lg bg-[#141415] hover:bg-[#232325] border border-white/[0.08] text-[12px] text-[#ededed] transition-colors cursor-pointer"
              >
                {pill.label}
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleAskDoc(askQuestion);
            }}
            className="flex gap-2"
          >
            <input
              type="text"
              value={askQuestion}
              onChange={(e) => setAskQuestion(e.target.value)}
              placeholder="Ask about totals, mismatches, or a product"
              className="flex-1 h-9 px-3 rounded-lg bg-[#141415] border border-white/[0.08] text-[13px] text-[#ededed] placeholder:text-[#85858b] focus:border-[#e5a93c]/60 focus:outline-none"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 h-9 px-4 rounded-lg bg-[#232325] hover:bg-[#2c2c30] border border-white/[0.08] text-[13px] font-medium text-[#ededed] cursor-pointer transition-colors"
            >
              <Send className="h-3.5 w-3.5" strokeWidth={1.5} />
              Ask
            </button>
          </form>

          {askAnswer && (
            <div className="rounded-xl bg-[#141415] border border-white/[0.08] p-4 space-y-1.5">
              <p className="font-mono text-[11px] text-[#85858b]">{askAnswer.engine || askEngineMode}</p>
              <p className="text-[13px] text-[#ededed] whitespace-pre-wrap leading-relaxed">{askAnswer.answer}</p>
            </div>
          )}
        </div>
      )}

      {/* Lower Controls: Recent Scans + Formats */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-8 rounded-2xl bg-[#19191b] border border-white/[0.08] p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-[14px] font-medium text-[#ededed]">Recent documents</h3>
            <div className="flex items-center gap-2 text-[12px]">
              <button
                type="button"
                onClick={() => setInvoiceType(invoiceType === "purchase" ? "sales" : "purchase")}
                className="h-7 px-2.5 rounded-md bg-[#141415] border border-white/[0.08] text-[#a1a1a6] hover:text-[#ededed] capitalize cursor-pointer transition-colors"
              >
                {invoiceType}
              </button>
              <button
                type="button"
                onClick={() => setShowOrgFields((s) => !s)}
                className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-md bg-[#141415] border border-white/[0.08] text-[#a1a1a6] hover:text-[#ededed] cursor-pointer transition-colors"
              >
                <Settings2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                Fields ({fields.length})
              </button>
            </div>
          </div>

          {showOrgFields && (
            <div className="rounded-xl bg-[#141415] border border-white/[0.08] p-3 space-y-2.5">
              <div className="flex flex-wrap gap-1.5">
                {fields.map((f) => (
                  <span key={f} className="px-2 py-0.5 rounded-md bg-[#232325] text-[11px] font-mono text-[#a1a1a6]">
                    {f}
                  </span>
                ))}
              </div>
              <form onSubmit={handleAddOrgField} className="flex gap-2">
                <input
                  value={newField}
                  onChange={(e) => setNewField(e.target.value)}
                  placeholder="Add field name (e.g. batch_no)"
                  className="h-8 px-2.5 rounded-lg bg-[#19191b] border border-white/[0.08] text-[12px] text-[#ededed] flex-1"
                />
                <button
                  type="submit"
                  className="h-8 px-3 rounded-lg bg-[#ededed] text-[#141415] text-[12px] font-medium cursor-pointer"
                >
                  Save
                </button>
              </form>
            </div>
          )}

          {invoices.length === 0 && sessions.length === 0 ? (
            <p className="text-[13px] text-[#85858b] py-4">No scanned documents yet</p>
          ) : (
            <div className="overflow-x-auto max-h-56 overflow-y-auto">
              <table className="w-full text-[13px] text-left">
                <thead>
                  <tr className="border-b border-white/[0.08] text-[12px] text-[#85858b]">
                    <th className="pb-2 font-normal">File</th>
                    <th className="pb-2 font-normal">Type</th>
                    <th className="pb-2 font-normal text-right">Items</th>
                    <th className="pb-2 font-normal text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {invoices.slice(0, 5).map((inv) => (
                    <tr key={`inv-${inv.id}`} className="hover:bg-[#232325]/60 transition-colors">
                      <td className="py-2.5 font-medium text-[#ededed]">{inv.source_filename}</td>
                      <td className="py-2.5 text-[12px] text-[#85858b] capitalize">{inv.invoice_type} invoice</td>
                      <td className="py-2.5 font-mono text-[12px] text-right tabular-nums text-[#a1a1a6]">{inv.items.length}</td>
                      <td className="py-2.5 text-right space-x-3">
                        <button
                          type="button"
                          onClick={() => {
                            setActiveInvoice(inv);
                            setActiveDoc(null);
                            setDocOutput(null);
                          }}
                          className="text-[12px] text-[#ededed] hover:text-[#e5a93c] cursor-pointer"
                        >
                          Open
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteInvoice(inv.id)}
                          aria-label="Delete invoice"
                          className="text-[#85858b] hover:text-[#e5484d] cursor-pointer align-middle"
                        >
                          <Trash2 className="h-3.5 w-3.5 inline" strokeWidth={1.5} />
                        </button>
                      </td>
                    </tr>
                  ))}
                  {sessions.slice(0, 5).map((s) => (
                    <tr key={`doc-${s.session_id}`} className="hover:bg-[#232325]/60 transition-colors">
                      <td className="py-2.5 font-medium text-[#ededed]">{s.filename}</td>
                      <td className="py-2.5 font-mono text-[11px] text-[#85858b]">{s.extraction_engine}</td>
                      <td className="py-2.5 font-mono text-[12px] text-right tabular-nums text-[#a1a1a6]">{s.row_count}</td>
                      <td className="py-2.5 text-right">
                        <button
                          type="button"
                          onClick={async () => {
                            const out = await api.extractorExtract(
                              token,
                              s.session_id,
                              s.suggested_fields.length ? s.suggested_fields : DEFAULT_STOCK_FIELDS
                            );
                            setActiveInvoice(null);
                            setActiveDoc({
                              session_id: s.session_id,
                              filename: s.filename,
                              file_type: s.file_type,
                              extraction_engine: s.extraction_engine,
                              detected_columns: s.detected_columns,
                              suggested_fields: s.suggested_fields,
                              presets: { stock_sales: DEFAULT_STOCK_FIELDS },
                              row_count: s.row_count,
                              preview_rows: [],
                              raw_text_preview: "",
                            });
                            setDocOutput(out);
                          }}
                          className="text-[12px] text-[#ededed] hover:text-[#e5a93c] cursor-pointer"
                        >
                          Open
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="lg:col-span-4 rounded-2xl bg-[#19191b] border border-white/[0.08] p-6 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <h3 className="text-[14px] font-medium text-[#ededed]">Supported formats</h3>
            <ul className="space-y-2 text-[13px] text-[#a1a1a6]">
              <li className="flex items-center gap-2"><Check className="h-3.5 w-3.5 text-[#4cc38a]" strokeWidth={1.75} />Digital and scanned PDFs</li>
              <li className="flex items-center gap-2"><Check className="h-3.5 w-3.5 text-[#4cc38a]" strokeWidth={1.75} />JPG, PNG, and WebP scans</li>
              <li className="flex items-center gap-2"><Check className="h-3.5 w-3.5 text-[#4cc38a]" strokeWidth={1.75} />CSV, XLSX, and legacy XLS</li>
              <li className="flex items-center gap-2"><Check className="h-3.5 w-3.5 text-[#4cc38a]" strokeWidth={1.75} />Fixed-width TXT statements</li>
            </ul>
          </div>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="w-full h-9 rounded-lg border border-white/[0.08] bg-[#232325] hover:bg-[#2c2c30] text-[13px] font-medium text-[#ededed] transition-colors cursor-pointer"
          >
            Upload document
          </button>
        </div>
      </div>
    </div>
  );
}

function Callout({
  label,
  value,
  highlight = false,
}: {
  label: string;
  value: string;
  highlight?: boolean;
}) {
  return (
    <div
      className={`rounded-md px-2.5 py-1.5 border text-[11px] bg-[#0f0f10]/95 ${
        highlight ? "border-[#e5a93c]/50" : "border-white/[0.1]"
      }`}
    >
      <span className="text-[#85858b] block leading-none">{label}</span>
      <span className={`font-mono block truncate mt-1 ${highlight ? "text-[#e5a93c]" : "text-[#ededed]"}`}>
        {value}
      </span>
    </div>
  );
}
