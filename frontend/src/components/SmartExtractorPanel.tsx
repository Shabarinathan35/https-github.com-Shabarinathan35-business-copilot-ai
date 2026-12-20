"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Download,
  FileSearch,
  Plus,
  Send,
  Sparkles,
  Table2,
  Upload,
  X,
} from "lucide-react";
import {
  api,
  type ExtractionOutputResult,
  type ExtractionSessionItem,
  type ExtractionUploadResult,
} from "@/lib/api";
import { Tilt3DCard } from "@/components/Scene3D";

interface SmartExtractorPanelProps {
  token: string;
}

const DEFAULT_STOCK_FIELDS = [
  "Name",
  "Pack Size",
  "Opening quantity",
  "Purchase quantity",
  "Sales quantity",
  "Closing quantity",
];

export function SmartExtractorPanel({ token }: SmartExtractorPanelProps) {
  const [sessions, setSessions] = useState<ExtractionSessionItem[]>([]);
  const [activeSession, setActiveSession] = useState<ExtractionUploadResult | null>(null);
  const [fields, setFields] = useState<string[]>(DEFAULT_STOCK_FIELDS);
  const [customField, setCustomField] = useState("");
  const [result, setResult] = useState<ExtractionOutputResult | null>(null);
  const [ragQ, setRagQ] = useState("");
  const [ragAnswer, setRagAnswer] = useState<{ answer: string; retrieved_chunks: string[] } | null>(null);
  const [busy, setBusy] = useState(false);
  const [banner, setBanner] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadSessions = useCallback(async () => {
    try {
      const res = await api.extractorSessions(token);
      setSessions(res.sessions);
    } catch {
      // ignore
    }
  }, [token]);

  useEffect(() => {
    loadSessions();
  }, [loadSessions]);

  async function handleUpload(file: File | null) {
    if (!file) return;
    setBusy(true);
    setError(null);
    setBanner(null);
    setResult(null);
    setRagAnswer(null);
    try {
      const res = await api.extractorUpload(token, file);
      setActiveSession(res);
      setFields(res.suggested_fields.length > 0 ? res.suggested_fields : DEFAULT_STOCK_FIELDS);
      setBanner(
        `Uploaded "${res.filename}" • Engine: ${res.extraction_engine} • Detected ${res.row_count} rows & ${res.detected_columns.length} columns. Confirm the data you need below!`
      );
      await loadSessions();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setBusy(false);
    }
  }

  async function handleExtract(sid = activeSession?.session_id, targetFields = fields) {
    if (!sid || targetFields.length === 0) return;
    setBusy(true);
    setError(null);
    try {
      const res = await api.extractorExtract(token, sid, targetFields);
      setResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Extraction failed");
    } finally {
      setBusy(false);
    }
  }

  async function handleExport(format: "csv" | "xlsx") {
    if (!activeSession || fields.length === 0) return;
    setError(null);
    try {
      const blob = await api.extractorExportBlob(token, activeSession.session_id, fields, format);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${activeSession.filename.replace(/\.[^.]+$/, "")}_extracted.${format}`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Export failed");
    }
  }

  async function handleAskRag(e: React.FormEvent) {
    e.preventDefault();
    if (!activeSession || !ragQ.trim()) return;
    setBusy(true);
    setError(null);
    try {
      const res = await api.extractorAsk(token, activeSession.session_id, ragQ.trim());
      setRagAnswer(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "RAG query failed");
    } finally {
      setBusy(false);
    }
  }

  function addField(val: string) {
    const clean = val.trim();
    if (!clean || fields.includes(clean)) return;
    setFields([...fields, clean]);
    setCustomField("");
  }

  function removeField(val: string) {
    if (fields.length <= 1) return;
    setFields(fields.filter((f) => f !== val));
  }

  return (
    <div className="space-y-6">
      {/* Step 1: Upload Any Business File */}
      <Tilt3DCard intensity={3}>
        <div className="rounded-2xl bg-[#130D21]/90 border border-white/15 p-6 shadow-xl space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-white flex items-center gap-2">
                <FileSearch className="h-4 w-4 text-amber-300" /> Dynamic RAG Document Extractor
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Step 1: Upload ANY business file (PDF, JPG, PNG, CSV, XLSX, legacy XLS, or fixed-width TXT).
                Step 2: Tell the AI exactly what columns you need — works for every business vertical.
              </p>
            </div>
          </div>

          <label className="flex items-center justify-center gap-3 rounded-2xl border-2 border-dashed border-purple-400/40 hover:border-purple-400 bg-white/5 p-6 cursor-pointer transition">
            <Upload className="h-6 w-6 text-amber-300 shrink-0" />
            <div className="text-xs">
              <p className="font-semibold text-white">
                {busy ? "Parsing & indexing RAG chunks..." : "Drop or select PDF, JPG, PNG, CSV, XLSX, XLS, or TXT (max 20 MB)"}
              </p>
              <p className="text-slate-400 mt-0.5">
                Auto-detects banner rows, fixed-width spaces, tables, and scanned images via RapidOCR &amp; pdfplumber
              </p>
            </div>
            <input
              type="file"
              accept=".pdf,.jpg,.jpeg,.png,.webp,.csv,.xlsx,.xls,.txt,.tsv"
              disabled={busy}
              className="hidden"
              onChange={(e) => {
                handleUpload(e.target.files?.[0] ?? null);
                e.target.value = "";
              }}
            />
          </label>

          {banner && (
            <div className="rounded-xl bg-emerald-500/15 border border-emerald-400/30 px-3.5 py-2.5 text-xs text-emerald-200">
              {banner}
            </div>
          )}
          {error && (
            <div className="rounded-xl bg-rose-500/15 border border-rose-400/30 px-3.5 py-2.5 text-xs text-rose-200">
              {error}
            </div>
          )}
        </div>
      </Tilt3DCard>

      {/* Step 2: Ask What Data Is Needed */}
      {activeSession && (
        <div className="rounded-2xl bg-[#130D21]/95 border border-purple-400/35 p-6 shadow-xl space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
            <div>
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-amber-300" /> Step 2: What data do you need from &ldquo;{activeSession.filename}&rdquo;?
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Detected {activeSession.row_count} rows • Engine:{" "}
                <span className="font-mono text-cyan-300">{activeSession.extraction_engine}</span>
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              {Object.entries(activeSession.presets).map(([key, presetFields]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setFields(presetFields)}
                  className="px-3 py-1.5 rounded-lg bg-white/5 hover:bg-purple-500/25 border border-white/15 text-[11px] font-semibold text-purple-200 capitalize cursor-pointer"
                >
                  {key.replace(/_/g, " ")}
                </button>
              ))}
            </div>
          </div>

          {/* Detected Columns from File */}
          <div className="space-y-1.5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Detected Columns in File (click to add)
            </p>
            <div className="flex flex-wrap gap-1.5">
              {activeSession.detected_columns.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => addField(c)}
                  className="px-2.5 py-1 rounded-full bg-white/5 hover:bg-white/15 border border-white/10 text-[11px] font-mono text-slate-300 cursor-pointer"
                >
                  + {c}
                </button>
              ))}
            </div>
          </div>

          {/* Selected Output Fields */}
          <div className="space-y-2">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-amber-300">
              Requested Output Fields ({fields.length})
            </p>
            <div className="flex flex-wrap gap-2">
              {fields.map((f, idx) => (
                <span
                  key={f}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-purple-500/20 border border-purple-400/40 text-xs font-semibold text-white"
                >
                  <span className="text-amber-300 font-mono text-[10px]">{idx + 1}.</span> {f}
                  <button
                    type="button"
                    onClick={() => removeField(f)}
                    className="text-slate-300 hover:text-rose-400 cursor-pointer"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-2">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  addField(customField);
                }}
                className="flex gap-2"
              >
                <input
                  type="text"
                  value={customField}
                  onChange={(e) => setCustomField(e.target.value)}
                  placeholder="Add custom field (e.g. Batch No, Rate)..."
                  className="px-3 py-2 rounded-xl bg-white/5 border border-white/15 text-xs text-white w-64"
                />
                <button
                  type="submit"
                  className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold text-white cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" /> Add
                </button>
              </form>

              <button
                type="button"
                disabled={busy}
                onClick={() => handleExtract()}
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-gradient-to-r from-purple-600 via-fuchsia-600 to-amber-500 hover:brightness-110 text-white text-xs font-semibold shadow-lg cursor-pointer disabled:opacity-50"
              >
                <Table2 className="h-3.5 w-3.5" /> {busy ? "Extracting..." : "Extract Requested Data"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Step 3: Extracted Table + Export + RAG Q&A */}
      {result && (
        <div className="rounded-2xl bg-[#130D21]/90 border border-white/15 p-6 shadow-xl space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-white">
                Extracted Output ({result.total_rows.toLocaleString()} rows)
              </h3>
              <div className="flex flex-wrap gap-2 mt-1.5">
                {result.fields.map((f) => (
                  <span
                    key={f}
                    className="text-[10px] font-mono px-2 py-0.5 rounded bg-white/5 border border-white/10 text-slate-300"
                  >
                    {f} ← <strong className="text-amber-300">{result.field_mapping[f] || "auto/split"}</strong>
                  </span>
                ))}
              </div>
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => handleExport("csv")}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-semibold text-white cursor-pointer"
              >
                <Download className="h-3.5 w-3.5 text-amber-300" /> CSV
              </button>
              <button
                type="button"
                onClick={() => handleExport("xlsx")}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" /> Excel (.xlsx)
              </button>
            </div>
          </div>

          {Object.keys(result.totals).length > 0 && (
            <div className="flex flex-wrap gap-3 text-xs font-mono bg-white/5 border border-white/10 rounded-xl p-3">
              {Object.entries(result.totals).map(([k, v]) => (
                <span key={k} className="text-slate-300">
                  {k}: <strong className="text-amber-300">{v.toLocaleString()}</strong>
                </span>
              ))}
            </div>
          )}

          <div className="overflow-x-auto max-h-96 overflow-y-auto rounded-xl border border-white/10">
            <table className="w-full text-xs text-left">
              <thead className="sticky top-0 bg-[#1B132D] text-purple-200 border-b border-white/10">
                <tr>
                  <th className="px-3 py-2">#</th>
                  {result.fields.map((f) => (
                    <th key={f} className="px-3 py-2 font-semibold whitespace-nowrap">
                      {f}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {result.rows.slice(0, 100).map((r, i) => (
                  <tr key={i} className="hover:bg-white/5">
                    <td className="px-3 py-2 font-mono text-slate-500">{i + 1}</td>
                    {result.fields.map((f) => (
                      <td key={f} className="px-3 py-2 text-slate-100 whitespace-nowrap tabular-nums">
                        {String(r[f] ?? "")}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* RAG Q&A over Uploaded Document */}
          <form onSubmit={handleAskRag} className="flex gap-2 pt-2 border-t border-white/10">
            <input
              type="text"
              value={ragQ}
              onChange={(e) => setRagQ(e.target.value)}
              placeholder="Ask RAG question about this file (e.g. closing stock for ACITROM)..."
              className="flex-1 px-3 py-2 rounded-xl bg-white/5 border border-white/15 text-xs text-white"
            />
            <button
              type="submit"
              disabled={busy || !ragQ.trim()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-xs font-semibold text-white cursor-pointer disabled:opacity-50"
            >
              <Send className="h-3.5 w-3.5" /> Ask File
            </button>
          </form>

          {ragAnswer && (
            <div className="rounded-xl bg-black/40 border border-purple-400/30 p-3.5 text-xs text-slate-200 whitespace-pre-wrap">
              {ragAnswer.answer}
            </div>
          )}
        </div>
      )}

      {/* Previous Uploaded Sessions */}
      {sessions.length > 0 && (
        <div className="rounded-2xl bg-[#130D21]/80 border border-white/10 p-5 space-y-3">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
            Recent Uploaded Documents ({sessions.length})
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {sessions.slice(0, 6).map((s) => (
              <button
                key={s.session_id}
                type="button"
                onClick={() => {
                  setActiveSession({
                    session_id: s.session_id,
                    filename: s.filename,
                    file_type: s.file_type,
                    extraction_engine: s.extraction_engine,
                    detected_columns: s.detected_columns,
                    suggested_fields: s.suggested_fields,
                    presets: {
                      stock_sales: DEFAULT_STOCK_FIELDS,
                      invoice_mrp_gst: ["Item Name", "Pack Size", "Quantity", "MRP", "Unit Price", "GST %", "Line Total"],
                      product_catalog: ["SKU", "Name", "Pack Size", "Category", "Price", "Stock"],
                    },
                    row_count: s.row_count,
                    preview_rows: [],
                    raw_text_preview: "",
                  });
                  setFields(s.suggested_fields.length ? s.suggested_fields : DEFAULT_STOCK_FIELDS);
                  handleExtract(s.session_id, s.suggested_fields.length ? s.suggested_fields : DEFAULT_STOCK_FIELDS);
                }}
                className="text-left rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 p-3 text-xs cursor-pointer transition"
              >
                <p className="font-semibold text-white truncate">{s.filename}</p>
                <p className="text-[11px] text-slate-400 mt-0.5 font-mono">
                  {s.extraction_engine} • {s.row_count} rows
                </p>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
