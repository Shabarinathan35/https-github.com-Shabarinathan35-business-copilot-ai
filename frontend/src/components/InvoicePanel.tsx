"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileText,
  Plus,
  Receipt,
  Save,
  Settings2,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { api, type InvoiceLineItem, type InvoiceRecord } from "@/lib/api";
import { Tilt3DCard } from "@/components/Scene3D";

interface InvoicePanelProps {
  token: string;
}

const SAMPLE_INVOICE_CSV = `invoice_number,invoice_date,party_name,gstin,po_number,hsn_code,item_name,sku,quantity,mrp,unit_price,gst_percent
INV-2026-101,2026-12-19,Apex Electronics Pvt Ltd,29ABCDE1234F1Z5,PO-7781,8471,Wireless Optical Mouse,SKU-101,4,599,499,18
INV-2026-101,2026-12-19,Apex Electronics Pvt Ltd,29ABCDE1234F1Z5,PO-7781,8471,Mechanical Keyboard,SKU-102,2,2499,2150,18
INV-2026-101,2026-12-19,Apex Electronics Pvt Ltd,29ABCDE1234F1Z5,PO-7781,8544,USB-C Multiport Hub,SKU-103,1,999,1150,18
`;

function downloadSampleInvoice() {
  const blob = new Blob([SAMPLE_INVOICE_CSV], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "sample_purchase_invoice.csv";
  a.click();
  URL.revokeObjectURL(url);
}

export function InvoicePanel({ token }: InvoicePanelProps) {
  const [invoiceType, setInvoiceType] = useState<"purchase" | "sales">("purchase");
  const [fields, setFields] = useState<string[]>([]);
  const [newField, setNewField] = useState("");
  const [showConfig, setShowConfig] = useState(false);

  const [invoices, setInvoices] = useState<InvoiceRecord[]>([]);
  const [active, setActive] = useState<InvoiceRecord | null>(null);
  const [busy, setBusy] = useState(false);
  const [banner, setBanner] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    try {
      const [cfg, list] = await Promise.all([
        api.invoiceConfig(token, invoiceType),
        api.listInvoices(token),
      ]);
      setFields(cfg.fields);
      setInvoices(list.invoices);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load invoices");
    }
  }, [token, invoiceType]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  async function handleSaveFields(updatedFields: string[]) {
    setError(null);
    try {
      const res = await api.saveInvoiceConfig(token, invoiceType, updatedFields);
      setFields(res.fields);
      setBanner(`Saved ${res.fields.length} required organization fields for ${invoiceType} invoices.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save field configuration");
    }
  }

  function addCustomField(e: React.FormEvent) {
    e.preventDefault();
    const cleaned = newField.trim().toLowerCase().replace(/\s+/g, "_");
    if (!cleaned || fields.includes(cleaned)) return;
    const next = [...fields, cleaned];
    setNewField("");
    handleSaveFields(next);
  }

  function removeField(f: string) {
    if (fields.length <= 1) return;
    handleSaveFields(fields.filter((x) => x !== f));
  }

  async function handleUpload(file: File | null) {
    if (!file) return;
    setBusy(true);
    setError(null);
    setBanner(null);
    try {
      const created = await api.uploadInvoice(token, file, invoiceType);
      setActive(created);
      setBanner(`Extracted "${created.source_filename}" (${created.items.length} line items). Review & verify below.`);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Invoice upload failed");
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveActive(markVerified: boolean) {
    if (!active) return;
    setBusy(true);
    setError(null);
    try {
      const updated = await api.updateInvoice(token, active.id, {
        invoice_number: active.invoice_number,
        invoice_date: active.invoice_date,
        party_name: active.party_name,
        gstin: active.gstin,
        status: markVerified ? "verified" : active.status,
        custom_data: active.custom_data,
        items: active.items,
      });
      setActive(updated);
      setBanner(markVerified ? `Invoice ${updated.invoice_number} verified & saved to database.` : "Invoice changes saved.");
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save invoice");
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete(id: number) {
    try {
      await api.deleteInvoice(token, id);
      if (active?.id === id) setActive(null);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete invoice");
    }
  }

  function updateLineItem(idx: number, patch: Partial<InvoiceLineItem>) {
    if (!active) return;
    const nextItems = active.items.map((it, i) => (i === idx ? { ...it, ...patch } : it));
    setActive({ ...active, items: nextItems });
  }

  function addBlankLineItem() {
    if (!active) return;
    const blank: InvoiceLineItem = {
      item_name: "New Item",
      sku: "",
      quantity: 1,
      mrp: 0,
      unit_price: 0,
      gst_percent: 18,
      gst_amount: 0,
      line_total: 0,
      mrp_ok: true,
      gst_ok: true,
    };
    setActive({ ...active, items: [...active.items, blank] });
  }

  return (
    <div className="space-y-6">
      {/* Top 3D Control & Upload Card */}
      <Tilt3DCard intensity={3}>
        <div className="rounded-2xl bg-white border border-slate-200 p-6 shadow-sm space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Receipt className="h-4 w-4 text-blue-600" /> AI Invoice Scanner (MRP &amp; GST Verifier)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Upload any Sales or Purchase invoice (PDF, JPG, PNG, CSV, Excel) — auto-checks MRP, GST, and your
                organization&apos;s custom fields to eliminate manual typing.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <div className="inline-flex rounded-xl bg-slate-100 p-1">
                {(["purchase", "sales"] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setInvoiceType(t)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize cursor-pointer transition ${
                      invoiceType === t ? "bg-white text-blue-700 shadow-xs" : "text-slate-600"
                    }`}
                  >
                    {t} Invoice
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => setShowConfig((s) => !s)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
              >
                <Settings2 className="h-3.5 w-3.5 text-indigo-600" /> Org Fields ({fields.length})
              </button>
            </div>
          </div>

          {/* Organization Custom Fields Configurator */}
          {showConfig && (
            <div className="rounded-xl bg-slate-900 text-white p-4 space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold">
                  What your organization needs to capture ({invoiceType.toUpperCase()}):
                </p>
                <span className="text-[11px] text-slate-400">Stored in database per organization</span>
              </div>

              <div className="flex flex-wrap gap-2">
                {fields.map((f) => (
                  <span
                    key={f}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-800 border border-slate-700 text-xs font-mono text-cyan-200"
                  >
                    {f}
                    <button
                      type="button"
                      onClick={() => removeField(f)}
                      className="text-slate-400 hover:text-rose-400 cursor-pointer"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
              </div>

              <form onSubmit={addCustomField} className="flex gap-2 max-w-md">
                <input
                  type="text"
                  value={newField}
                  onChange={(e) => setNewField(e.target.value)}
                  placeholder="Add field (e.g. batch_no, eway_bill, po_number)"
                  className="flex-1 px-3 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-xs text-white"
                />
                <button
                  type="submit"
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-cyan-500 text-slate-950 text-xs font-semibold cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" /> Add
                </button>
              </form>
            </div>
          )}

          {/* Upload Dropzone */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-4">
            <label className="flex-1 flex items-center justify-center gap-3 rounded-2xl border-2 border-dashed border-blue-300 hover:border-blue-500 bg-blue-50/40 p-5 cursor-pointer transition">
              <Upload className="h-5 w-5 text-blue-600 shrink-0" />
              <div className="text-xs">
                <p className="font-semibold text-slate-800">
                  {busy ? "Extracting invoice & checking MRP / GST..." : `Upload ${invoiceType.toUpperCase()} Invoice (PDF, JPG, PNG, CSV, Excel)`}
                </p>
                <p className="text-slate-500 mt-0.5">Auto-extracts items, MRP, GST %, GSTIN, and custom org fields</p>
              </div>
              <input
                type="file"
                accept=".pdf,.jpg,.jpeg,.png,.webp,.csv,.xlsx,.xls,.txt"
                disabled={busy}
                className="hidden"
                onChange={(e) => handleUpload(e.target.files?.[0] ?? null)}
              />
            </label>

            <button
              type="button"
              onClick={downloadSampleInvoice}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-3 rounded-2xl border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer shrink-0"
            >
              <Download className="h-4 w-4 text-blue-600" /> Sample Invoice CSV
            </button>
          </div>

          {banner && (
            <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 text-xs text-emerald-800">
              {banner}
            </div>
          )}
          {error && (
            <div className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs text-rose-700">
              {error}
            </div>
          )}
        </div>
      </Tilt3DCard>

      {/* Active Extracted Invoice Review & MRP/GST Verification */}
      {active && (
        <div className="rounded-2xl bg-white border border-blue-200 p-6 shadow-md space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div>
              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 rounded-md bg-blue-100 text-blue-800 text-[10px] font-bold uppercase">
                  {active.invoice_type}
                </span>
                <span className="text-sm font-bold text-slate-900">{active.source_filename}</span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                    active.status === "verified"
                      ? "bg-emerald-100 text-emerald-700"
                      : "bg-amber-100 text-amber-800"
                  }`}
                >
                  {active.status}
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-1">{active.validation_notes}</p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => handleSaveActive(false)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
              >
                <Save className="h-3.5 w-3.5" /> Save Draft
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => handleSaveActive(true)}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
              >
                <CheckCircle2 className="h-3.5 w-3.5" /> Verify &amp; Store
              </button>
            </div>
          </div>

          {/* Header Fields */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            <div>
              <label className="block font-semibold text-slate-600 mb-1">Invoice Number</label>
              <input
                value={active.invoice_number}
                onChange={(e) => setActive({ ...active, invoice_number: e.target.value })}
                className="w-full px-3 py-1.5 rounded-lg border border-slate-300"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-600 mb-1">Invoice Date</label>
              <input
                value={active.invoice_date}
                onChange={(e) => setActive({ ...active, invoice_date: e.target.value })}
                placeholder="YYYY-MM-DD"
                className="w-full px-3 py-1.5 rounded-lg border border-slate-300"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-600 mb-1">Vendor / Customer</label>
              <input
                value={active.party_name}
                onChange={(e) => setActive({ ...active, party_name: e.target.value })}
                className="w-full px-3 py-1.5 rounded-lg border border-slate-300"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-600 mb-1">GSTIN</label>
              <input
                value={active.gstin}
                onChange={(e) => setActive({ ...active, gstin: e.target.value })}
                className="w-full px-3 py-1.5 rounded-lg border border-slate-300 font-mono"
              />
            </div>
          </div>

          {/* Custom Org Fields */}
          {fields.filter((f) => !["invoice_number", "invoice_date", "party_name", "gstin", "mrp", "gst_percent"].includes(f)).length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs bg-slate-50 p-3.5 rounded-xl border border-slate-200">
              {fields
                .filter((f) => !["invoice_number", "invoice_date", "party_name", "gstin", "mrp", "gst_percent"].includes(f))
                .map((f) => (
                  <div key={f}>
                    <label className="block font-semibold text-slate-600 mb-1 font-mono">{f}</label>
                    <input
                      value={active.custom_data[f] || ""}
                      onChange={(e) =>
                        setActive({
                          ...active,
                          custom_data: { ...active.custom_data, [f]: e.target.value },
                        })
                      }
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white"
                    />
                  </div>
                ))}
            </div>
          )}

          {/* Line Items MRP & GST Table */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600">
                Line Items &amp; MRP / GST Checks
              </h3>
              <button
                type="button"
                onClick={addBlankLineItem}
                className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-700 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" /> Add Row
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="pb-2">Item</th>
                    <th className="pb-2">Qty</th>
                    <th className="pb-2">MRP</th>
                    <th className="pb-2">Unit Price</th>
                    <th className="pb-2">GST %</th>
                    <th className="pb-2">Total</th>
                    <th className="pb-2">Checks</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {active.items.map((it, idx) => (
                    <tr key={idx}>
                      <td className="py-2 pr-2">
                        <input
                          value={it.item_name}
                          onChange={(e) => updateLineItem(idx, { item_name: e.target.value })}
                          className="w-40 px-2 py-1 rounded border border-slate-200"
                        />
                      </td>
                      <td className="py-2 pr-2">
                        <input
                          type="number"
                          value={it.quantity}
                          onChange={(e) => updateLineItem(idx, { quantity: Number(e.target.value) })}
                          className="w-16 px-2 py-1 rounded border border-slate-200 tabular-nums"
                        />
                      </td>
                      <td className="py-2 pr-2">
                        <input
                          type="number"
                          value={it.mrp}
                          onChange={(e) => updateLineItem(idx, { mrp: Number(e.target.value) })}
                          className="w-20 px-2 py-1 rounded border border-slate-200 tabular-nums"
                        />
                      </td>
                      <td className="py-2 pr-2">
                        <input
                          type="number"
                          value={it.unit_price}
                          onChange={(e) => updateLineItem(idx, { unit_price: Number(e.target.value) })}
                          className="w-20 px-2 py-1 rounded border border-slate-200 tabular-nums"
                        />
                      </td>
                      <td className="py-2 pr-2">
                        <input
                          type="number"
                          value={it.gst_percent}
                          onChange={(e) => updateLineItem(idx, { gst_percent: Number(e.target.value) })}
                          className="w-16 px-2 py-1 rounded border border-slate-200 tabular-nums"
                        />
                      </td>
                      <td className="py-2 pr-2 font-mono tabular-nums">{it.line_total.toFixed(2)}</td>
                      <td className="py-2 flex items-center gap-1.5">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                            it.mrp_ok ? "bg-emerald-100 text-emerald-700" : "bg-rose-100 text-rose-700"
                          }`}
                        >
                          {it.mrp_ok ? "MRP OK" : "MRP > Rate!"}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                            it.gst_ok ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-800"
                          }`}
                        >
                          {it.gst_ok ? "GST OK" : "GST Check"}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex justify-end gap-6 pt-3 border-t border-slate-100 text-xs font-mono">
              <span>Subtotal: <strong>{active.subtotal.toFixed(2)}</strong></span>
              <span>GST Total: <strong>{active.gst_total.toFixed(2)}</strong></span>
              <span className="text-blue-700">Grand Total: <strong>{active.grand_total.toFixed(2)}</strong></span>
            </div>
          </div>
        </div>
      )}

      {/* Stored Invoices Ledger */}
      <div className="rounded-2xl bg-white border border-slate-200 p-6 shadow-sm space-y-4">
        <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
          <FileText className="h-4 w-4 text-indigo-600" /> Stored Sales &amp; Purchase Invoices ({invoices.length})
        </h3>
        {invoices.length === 0 ? (
          <p className="text-xs text-slate-400 py-6 text-center">No invoices stored yet. Upload one above!</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="pb-2">Type</th>
                  <th className="pb-2">Invoice #</th>
                  <th className="pb-2">Party</th>
                  <th className="pb-2">Items</th>
                  <th className="pb-2 text-right">GST</th>
                  <th className="pb-2 text-right">Grand Total</th>
                  <th className="pb-2">Status</th>
                  <th className="pb-2 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {invoices.map((inv) => {
                  const hasAlert = inv.items.some((i) => !i.mrp_ok || !i.gst_ok);
                  return (
                    <tr key={inv.id} className="hover:bg-slate-50">
                      <td className="py-2.5 uppercase font-bold text-[10px] text-slate-600">{inv.invoice_type}</td>
                      <td className="py-2.5 font-mono font-semibold text-slate-900">{inv.invoice_number}</td>
                      <td className="py-2.5 text-slate-700">{inv.party_name || inv.source_filename}</td>
                      <td className="py-2.5 tabular-nums">{inv.items.length}</td>
                      <td className="py-2.5 text-right font-mono tabular-nums">{inv.gst_total.toFixed(2)}</td>
                      <td className="py-2.5 text-right font-mono font-semibold tabular-nums">
                        {inv.grand_total.toFixed(2)}
                      </td>
                      <td className="py-2.5">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                            hasAlert
                              ? "bg-rose-100 text-rose-700"
                              : inv.status === "verified"
                              ? "bg-emerald-100 text-emerald-700"
                              : "bg-amber-100 text-amber-800"
                          }`}
                        >
                          {hasAlert && <AlertTriangle className="h-3 w-3" />}
                          {hasAlert ? "Check MRP/GST" : inv.status}
                        </span>
                      </td>
                      <td className="py-2.5 text-right space-x-2">
                        <button
                          type="button"
                          onClick={() => setActive(inv)}
                          className="text-blue-600 hover:underline font-semibold cursor-pointer"
                        >
                          Open
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(inv.id)}
                          className="text-slate-400 hover:text-rose-600 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5 inline" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
