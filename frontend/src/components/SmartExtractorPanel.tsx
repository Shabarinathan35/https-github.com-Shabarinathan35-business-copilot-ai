"use client";

import { useCallback, useEffect, useState } from "react";
import { Download, Plus, Send, Table2, Upload, X } from "lucide-react";
import {
  api,
  type ExtractionOutputResult,
  type ExtractionSessionItem,
  type ExtractionUploadResult,
} from "@/lib/api";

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
  const [query, setQuery] = useState("");
  const [answer, setAnswer] = useState<{ answer: string; engine?: string } | null>(null);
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
    setAnswer(null);
    try {
      const res = await api.extractorUpload(token, file);
      setActiveSession(res);
      setFields(res.suggested_fields.length > 0 ? res.suggested_fields : DEFAULT_STOCK_FIELDS);
      setBanner(`Uploaded ${res.filename} — ${res.row_count} rows and ${res.detected_columns.length} columns detected`);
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

  async function handleAsk(e: React.FormEvent) {
    e.preventDefault();
    if (!activeSession || !query.trim()) return;
    setBusy(true);
    setError(null);
    try {
      const res = await api.extractorAsk(token, activeSession.session_id, query.trim(), "non_rag");
      setAnswer(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Query failed");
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
      <div>
        <h1 className="text-[28px] font-medium tracking-[-0.02em] text-[#ededed]">Extractor</h1>
        <p className="text-[13px] text-[#85858b] mt-1">
          Upload any PDF, image, CSV, Excel, or fixed-width TXT file and choose the exact output columns you need
        </p>
      </div>

      {/* Step 1: Upload */}
      <div className="rounded-2xl bg-[#19191b] border border-white/[0.08] p-6 space-y-4">
        <label className="flex flex-col items-center justify-center rounded-xl border border-dashed border-white/[0.14] hover:border-[#e5a93c]/60 bg-[#141415] p-8 cursor-pointer transition-colors text-center">
          <Upload className="h-5 w-5 text-[#85858b] mb-2" strokeWidth={1.5} />
          <p className="text-[13px] font-medium text-[#ededed]">
            {busy ? "Parsing document" : "Select PDF, JPG, PNG, CSV, XLSX, XLS, or TXT"}
          </p>
          <p className="text-[12px] text-[#85858b] mt-0.5">Maximum 20 MB</p>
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
          <div className="rounded-lg bg-[#4cc38a]/10 border border-[#4cc38a]/25 px-3.5 py-2.5 text-[13px] text-[#7ed9ac]">
            {banner}
          </div>
        )}
        {error && (
          <div className="rounded-lg bg-[#e5484d]/10 border border-[#e5484d]/25 px-3.5 py-2.5 text-[13px] text-[#f59c9f]">
            {error}
          </div>
        )}
      </div>

      {/* Step 2: Field Selection */}
      {activeSession && (
        <div className="rounded-2xl bg-[#19191b] border border-white/[0.08] p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] pb-4">
            <div>
              <h2 className="text-[14px] font-medium text-[#ededed]">{activeSession.filename}</h2>
              <p className="text-[12px] text-[#85858b] font-mono mt-0.5">
                {activeSession.row_count} rows · {activeSession.extraction_engine}
              </p>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {Object.entries(activeSession.presets).map(([key, presetFields]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setFields(presetFields)}
                  className="h-8 px-3 rounded-lg bg-[#141415] hover:bg-[#232325] border border-white/[0.08] text-[12px] text-[#a1a1a6] hover:text-[#ededed] capitalize cursor-pointer transition-colors"
                >
                  {key.replace(/_/g, " ")}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <p className="text-[12px] text-[#85858b]">Detected columns (click to add)</p>
            <div className="flex flex-wrap gap-1.5">
              {activeSession.detected_columns.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => addField(c)}
                  className="h-7 px-2.5 rounded-md bg-[#141415] hover:bg-[#232325] border border-white/[0.08] text-[12px] font-mono text-[#a1a1a6] hover:text-[#ededed] cursor-pointer transition-colors"
                >
                  + {c}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-3">
            <p className="text-[12px] text-[#85858b]">Output columns ({fields.length})</p>
            <div className="flex flex-wrap gap-1.5">
              {fields.map((f, idx) => (
                <span
                  key={f}
                  className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-[#232325] border border-white/[0.1] text-[12px] text-[#ededed]"
                >
                  <span className="text-[#85858b] font-mono text-[11px]">{idx + 1}</span>
                  {f}
                  <button
                    type="button"
                    onClick={() => removeField(f)}
                    className="text-[#85858b] hover:text-[#e5484d] cursor-pointer"
                  >
                    <X className="h-3 w-3" strokeWidth={1.5} />
                  </button>
                </span>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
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
                  placeholder="Add custom column"
                  className="h-9 px-3 rounded-lg bg-[#141415] border border-white/[0.08] text-[13px] text-[#ededed] w-56"
                />
                <button
                  type="submit"
                  className="inline-flex items-center gap-1 h-9 px-3 rounded-lg bg-[#232325] hover:bg-[#2c2c30] border border-white/[0.08] text-[13px] text-[#ededed] cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" strokeWidth={1.5} />
                  Add
                </button>
              </form>

              <button
                type="button"
                disabled={busy}
                onClick={() => handleExtract()}
                className="inline-flex items-center gap-1.5 h-9 px-4 rounded-lg bg-[#ededed] text-[#141415] hover:bg-white text-[13px] font-medium cursor-pointer disabled:opacity-45"
              >
                <Table2 className="h-4 w-4" strokeWidth={1.5} />
                {busy ? "Extracting" : "Extract rows"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Step 3: Output Table + Export + Exact Analytics */}
      {result && (
        <div className="rounded-2xl bg-[#19191b] border border-white/[0.08] p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-1">
              <h2 className="text-[14px] font-medium text-[#ededed]">
                Output <span className="font-mono text-[#85858b] ml-1 tabular-nums">{result.total_rows.toLocaleString()} rows</span>
              </h2>
              <div className="flex flex-wrap gap-2">
                {result.fields.map((f) => (
                  <span key={f} className="text-[11px] font-mono text-[#85858b]">
                    {f} ← <span className="text-[#a1a1a6]">{result.field_mapping[f] || "auto"}</span>
                  </span>
                ))}
              </div>
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => handleExport("csv")}
                className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-[#141415] hover:bg-[#232325] border border-white/[0.08] text-[12px] text-[#ededed] cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" strokeWidth={1.5} />
                CSV
              </button>
              <button
                type="button"
                onClick={() => handleExport("xlsx")}
                className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-[#ededed] text-[#141415] hover:bg-white text-[12px] font-medium cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" strokeWidth={1.75} />
                Excel
              </button>
            </div>
          </div>

          {Object.keys(result.totals).length > 0 && (
            <div className="flex flex-wrap gap-x-6 gap-y-2 text-[12px] font-mono border-y border-white/[0.06] py-3 tabular-nums">
              {Object.entries(result.totals).map(([k, v]) => (
                <span key={k} className="text-[#85858b]">
                  {k} <strong className="text-[#ededed] font-medium ml-1">{v.toLocaleString()}</strong>
                </span>
              ))}
            </div>
          )}

          <div className="overflow-x-auto max-h-96 overflow-y-auto rounded-xl border border-white/[0.08] bg-[#141415]">
            <table className="w-full text-[13px] text-left">
              <thead className="sticky top-0 bg-[#19191b] text-[12px] text-[#85858b] border-b border-white/[0.08]">
                <tr>
                  <th className="px-3 py-2 font-normal">#</th>
                  {result.fields.map((f) => (
                    <th key={f} className="px-3 py-2 font-normal whitespace-nowrap">
                      {f}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {result.rows.slice(0, 100).map((r, i) => (
                  <tr key={i} className="hover:bg-[#19191b] transition-colors">
                    <td className="px-3 py-2 font-mono text-[12px] text-[#85858b] tabular-nums">{i + 1}</td>
                    {result.fields.map((f) => (
                      <td key={f} className="px-3 py-2 text-[#ededed] whitespace-nowrap tabular-nums">
                        {String(r[f] ?? "")}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <form onSubmit={handleAsk} className="flex gap-2 pt-2 border-t border-white/[0.08]">
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Ask about totals, mismatches, or a product"
              className="flex-1 h-9 px-3 rounded-lg bg-[#141415] border border-white/[0.08] text-[13px] text-[#ededed]"
            />
            <button
              type="submit"
              disabled={busy || !query.trim()}
              className="inline-flex items-center gap-1.5 h-9 px-4 rounded-lg bg-[#232325] hover:bg-[#2c2c30] border border-white/[0.08] text-[13px] text-[#ededed] cursor-pointer disabled:opacity-45"
            >
              <Send className="h-3.5 w-3.5" strokeWidth={1.5} />
              Ask
            </button>
          </form>

          {answer && (
            <div className="rounded-xl bg-[#141415] border border-white/[0.08] p-4 space-y-1">
              {answer.engine && <p className="font-mono text-[11px] text-[#85858b]">{answer.engine}</p>}
              <p className="text-[13px] text-[#ededed] whitespace-pre-wrap">{answer.answer}</p>
            </div>
          )}
        </div>
      )}

      {/* Recent Sessions */}
      {sessions.length > 0 && (
        <div className="rounded-2xl bg-[#19191b] border border-white/[0.08] p-5 space-y-3">
          <h2 className="text-[14px] font-medium text-[#ededed]">Recent documents</h2>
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
                  const nextFields = s.suggested_fields.length ? s.suggested_fields : DEFAULT_STOCK_FIELDS;
                  setFields(nextFields);
                  handleExtract(s.session_id, nextFields);
                }}
                className="text-left rounded-xl bg-[#141415] hover:bg-[#232325] border border-white/[0.08] p-3.5 text-[12px] cursor-pointer transition-colors"
              >
                <p className="font-medium text-[#ededed] truncate">{s.filename}</p>
                <p className="text-[11px] text-[#85858b] mt-0.5 font-mono tabular-nums">
                  {s.extraction_engine} · {s.row_count} rows
                </p>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
