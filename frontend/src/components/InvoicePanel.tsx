"use client";

import { useCallback, useEffect, useState } from "react";
import { Check, Download, Plus, Save, Settings2, Trash2, Upload, X } from "lucide-react";
import { api, type InvoiceLineItem, type InvoiceRecord } from "@/lib/api";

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
      setBanner(`Saved ${res.fields.length} required fields for ${invoiceType} invoices`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save field configuration");
    }
  }

  function addCustomField(e: React.FormEvent) {
    e.preventDefault();
    const cleaned = newField.trim().toLowerCase().replace(/\s+/g, "_");
    if (!cleaned || fields.includes(cleaned)) return;
    setNewField("");
    handleSaveFields([...fields, cleaned]);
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
      setBanner(`Extracted ${created.source_filename} — ${created.items.length} line items`);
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
      setBanner(markVerified ? `Invoice ${updated.invoice_number} verified` : "Draft saved");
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
    setActive({ ...active, items: active.items.map((it, i) => (i === idx ? { ...it, ...patch } : it)) });
  }

  function addBlankLineItem() {
    if (!active) return;
    setActive({
      ...active,
      items: [
        ...active.items,
        {
          item_name: "New item",
          sku: "",
          quantity: 1,
          mrp: 0,
          unit_price: 0,
          gst_percent: 18,
          gst_amount: 0,
          line_total: 0,
          mrp_ok: true,
          gst_ok: true,
        },
      ],
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-medium tracking-[-0.02em] text-[#ededed]">Invoices</h1>
          <p className="text-[13px] text-[#85858b] mt-1">
            Review extracted sales and purchase invoices, verify MRP and GST, and manage custom organization fields
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-lg bg-[#19191b] border border-white/[0.08] p-1 text-[12px]">
            {(["purchase", "sales"] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setInvoiceType(t)}
                className={`h-7 px-3 rounded-md font-medium capitalize cursor-pointer transition-colors ${
                  invoiceType === t ? "bg-[#232325] text-[#ededed]" : "text-[#85858b] hover:text-[#ededed]"
                }`}
              >
                {t}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setShowConfig((s) => !s)}
            className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-white/[0.08] bg-[#19191b] hover:bg-[#232325] text-[13px] text-[#ededed] cursor-pointer transition-colors"
          >
            <Settings2 className="h-4 w-4 text-[#85858b]" strokeWidth={1.5} />
            Fields ({fields.length})
          </button>
        </div>
      </div>

      {/* Upload Bar */}
      <div className="rounded-2xl bg-[#19191b] border border-white/[0.08] p-5 space-y-4">
        {showConfig && (
          <div className="rounded-xl bg-[#141415] border border-white/[0.08] p-4 space-y-3">
            <p className="text-[12px] text-[#a1a1a6]">Required fields for {invoiceType} invoices</p>
            <div className="flex flex-wrap gap-1.5">
              {fields.map((f) => (
                <span
                  key={f}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#232325] border border-white/[0.08] text-[12px] font-mono text-[#ededed]"
                >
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
            <form onSubmit={addCustomField} className="flex gap-2 max-w-md">
              <input
                type="text"
                value={newField}
                onChange={(e) => setNewField(e.target.value)}
                placeholder="Add field (e.g. batch_no)"
                className="flex-1 h-8 px-3 rounded-lg bg-[#19191b] border border-white/[0.08] text-[12px] text-[#ededed]"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1 h-8 px-3 rounded-lg bg-[#ededed] text-[#141415] text-[12px] font-medium cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" strokeWidth={1.75} />
                Add
              </button>
            </form>
          </div>
        )}

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <label className="flex-1 flex items-center justify-center gap-2.5 h-16 rounded-xl border border-dashed border-white/[0.14] hover:border-[#e5a93c]/60 bg-[#141415] px-4 cursor-pointer transition-colors">
            <Upload className="h-4 w-4 text-[#85858b] shrink-0" strokeWidth={1.5} />
            <span className="text-[13px] text-[#ededed]">
              {busy ? "Extracting invoice" : `Upload ${invoiceType} invoice (PDF, JPG, PNG, CSV, Excel)`}
            </span>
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
            className="inline-flex items-center justify-center gap-1.5 h-16 px-4 rounded-xl border border-white/[0.08] bg-[#141415] hover:bg-[#232325] text-[13px] text-[#a1a1a6] hover:text-[#ededed] cursor-pointer transition-colors shrink-0"
          >
            <Download className="h-4 w-4" strokeWidth={1.5} />
            Sample CSV
          </button>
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
      </div>

      {/* Active Invoice Editor */}
      {active && (
        <div className="rounded-2xl bg-[#19191b] border border-white/[0.12] p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] pb-4">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2 text-[13px]">
                <span className="font-medium text-[#ededed]">{active.source_filename}</span>
                <span className="font-mono text-[11px] text-[#85858b] capitalize">{active.invoice_type}</span>
                <span className="inline-flex items-center gap-1.5 text-[12px] text-[#a1a1a6] capitalize">
                  <span
                    className="h-1.5 w-1.5 rounded-full"
                    style={{ backgroundColor: active.status === "verified" ? "#4cc38a" : "#e5a93c" }}
                  />
                  {active.status}
                </span>
              </div>
              {active.validation_notes && (
                <p className="text-[12px] text-[#85858b]">{active.validation_notes}</p>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => handleSaveActive(false)}
                className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-white/[0.08] bg-[#232325] hover:bg-[#2c2c30] text-[12px] font-medium text-[#ededed] cursor-pointer"
              >
                <Save className="h-3.5 w-3.5" strokeWidth={1.5} />
                Save draft
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => handleSaveActive(true)}
                className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-[#ededed] text-[#141415] hover:bg-white text-[12px] font-medium cursor-pointer"
              >
                <Check className="h-3.5 w-3.5" strokeWidth={1.75} />
                Verify
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-[12px]">
            <Field label="Invoice number" value={active.invoice_number} onChange={(v) => setActive({ ...active, invoice_number: v })} />
            <Field label="Invoice date" value={active.invoice_date} placeholder="YYYY-MM-DD" onChange={(v) => setActive({ ...active, invoice_date: v })} />
            <Field label="Vendor / customer" value={active.party_name} onChange={(v) => setActive({ ...active, party_name: v })} />
            <Field label="GSTIN" value={active.gstin} mono onChange={(v) => setActive({ ...active, gstin: v })} />
          </div>

          {fields.filter((f) => !["invoice_number", "invoice_date", "party_name", "gstin", "mrp", "gst_percent"].includes(f)).length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-[12px] bg-[#141415] p-4 rounded-xl border border-white/[0.08]">
              {fields
                .filter((f) => !["invoice_number", "invoice_date", "party_name", "gstin", "mrp", "gst_percent"].includes(f))
                .map((f) => (
                  <Field
                    key={f}
                    label={f}
                    mono
                    value={active.custom_data[f] || ""}
                    onChange={(v) => setActive({ ...active, custom_data: { ...active.custom_data, [f]: v } })}
                  />
                ))}
            </div>
          )}

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-[13px] font-medium text-[#ededed]">Line items</h3>
              <button
                type="button"
                onClick={addBlankLineItem}
                className="inline-flex items-center gap-1 text-[12px] text-[#a1a1a6] hover:text-[#e5a93c] cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" strokeWidth={1.5} />
                Add row
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-[13px] text-left">
                <thead>
                  <tr className="border-b border-white/[0.08] text-[12px] text-[#85858b]">
                    <th className="pb-2 font-normal">Item</th>
                    <th className="pb-2 font-normal">Qty</th>
                    <th className="pb-2 font-normal">MRP</th>
                    <th className="pb-2 font-normal">Unit price</th>
                    <th className="pb-2 font-normal">GST %</th>
                    <th className="pb-2 font-normal text-right">Total</th>
                    <th className="pb-2 font-normal text-right">Check</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {active.items.map((it, idx) => (
                    <tr key={idx}>
                      <td className="py-2 pr-2">
                        <input
                          value={it.item_name}
                          onChange={(e) => updateLineItem(idx, { item_name: e.target.value })}
                          className="w-44 h-8 px-2 rounded-md border border-white/[0.08] bg-[#141415] text-[#ededed] text-[12px]"
                        />
                      </td>
                      <td className="py-2 pr-2">
                        <input
                          type="number"
                          value={it.quantity}
                          onChange={(e) => updateLineItem(idx, { quantity: Number(e.target.value) })}
                          className="w-16 h-8 px-2 rounded-md border border-white/[0.08] bg-[#141415] text-[#ededed] font-mono text-[12px] tabular-nums"
                        />
                      </td>
                      <td className="py-2 pr-2">
                        <input
                          type="number"
                          value={it.mrp}
                          onChange={(e) => updateLineItem(idx, { mrp: Number(e.target.value) })}
                          className="w-20 h-8 px-2 rounded-md border border-white/[0.08] bg-[#141415] text-[#ededed] font-mono text-[12px] tabular-nums"
                        />
                      </td>
                      <td className="py-2 pr-2">
                        <input
                          type="number"
                          value={it.unit_price}
                          onChange={(e) => updateLineItem(idx, { unit_price: Number(e.target.value) })}
                          className="w-20 h-8 px-2 rounded-md border border-white/[0.08] bg-[#141415] text-[#ededed] font-mono text-[12px] tabular-nums"
                        />
                      </td>
                      <td className="py-2 pr-2">
                        <input
                          type="number"
                          value={it.gst_percent}
                          onChange={(e) => updateLineItem(idx, { gst_percent: Number(e.target.value) })}
                          className="w-16 h-8 px-2 rounded-md border border-white/[0.08] bg-[#141415] text-[#ededed] font-mono text-[12px] tabular-nums"
                        />
                      </td>
                      <td className="py-2 pr-2 text-right font-mono text-[12px] tabular-nums text-[#ededed]">
                        {it.line_total.toFixed(2)}
                      </td>
                      <td className="py-2 text-right text-[11px] whitespace-nowrap">
                        <span className="inline-flex items-center gap-1.5 text-[#a1a1a6]">
                          <span
                            className="h-1.5 w-1.5 rounded-full"
                            style={{ backgroundColor: it.mrp_ok && it.gst_ok ? "#4cc38a" : "#e5484d" }}
                          />
                          {!it.mrp_ok ? "MRP over rate" : !it.gst_ok ? "Check GST" : "OK"}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex justify-end gap-6 pt-3 border-t border-white/[0.08] text-[12px] font-mono text-[#a1a1a6] tabular-nums">
              <span>Subtotal <strong className="text-[#ededed] font-medium ml-1">{active.subtotal.toFixed(2)}</strong></span>
              <span>GST <strong className="text-[#ededed] font-medium ml-1">{active.gst_total.toFixed(2)}</strong></span>
              <span>Grand total <strong className="text-[#e5a93c] font-medium ml-1">{active.grand_total.toFixed(2)}</strong></span>
            </div>

            {active.raw_text && (
              <details className="pt-2">
                <summary className="text-[12px] text-[#85858b] hover:text-[#ededed] cursor-pointer">
                  Raw extracted text
                </summary>
                <pre className="mt-2 max-h-48 overflow-auto rounded-lg bg-[#141415] border border-white/[0.08] p-3 text-[11px] font-mono text-[#a1a1a6] whitespace-pre-wrap">
                  {active.raw_text}
                </pre>
              </details>
            )}
          </div>
        </div>
      )}

      {/* Stored Invoices Ledger */}
      <div className="rounded-2xl bg-[#19191b] border border-white/[0.08] p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-[14px] font-medium text-[#ededed]">Stored invoices</h2>
          <span className="font-mono text-[12px] text-[#85858b] tabular-nums">{invoices.length}</span>
        </div>

        {invoices.length === 0 ? (
          <p className="text-[13px] text-[#85858b] py-6 text-center">No invoices stored yet</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-[13px] text-left">
              <thead>
                <tr className="border-b border-white/[0.08] text-[12px] text-[#85858b]">
                  <th className="pb-2.5 font-normal">Type</th>
                  <th className="pb-2.5 font-normal">Invoice</th>
                  <th className="pb-2.5 font-normal">Party</th>
                  <th className="pb-2.5 font-normal text-right">Items</th>
                  <th className="pb-2.5 font-normal text-right">GST</th>
                  <th className="pb-2.5 font-normal text-right">Total</th>
                  <th className="pb-2.5 font-normal">Status</th>
                  <th className="pb-2.5 font-normal text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {invoices.map((inv) => {
                  const hasAlert = inv.items.some((i) => !i.mrp_ok || !i.gst_ok);
                  return (
                    <tr key={inv.id} className="hover:bg-[#232325]/60 transition-colors">
                      <td className="py-2.5 text-[12px] text-[#85858b] capitalize">{inv.invoice_type}</td>
                      <td className="py-2.5 font-mono text-[12px] text-[#ededed]">{inv.invoice_number}</td>
                      <td className="py-2.5 text-[#a1a1a6]">{inv.party_name || inv.source_filename}</td>
                      <td className="py-2.5 text-right font-mono text-[12px] tabular-nums text-[#a1a1a6]">{inv.items.length}</td>
                      <td className="py-2.5 text-right font-mono text-[12px] tabular-nums text-[#a1a1a6]">{inv.gst_total.toFixed(2)}</td>
                      <td className="py-2.5 text-right font-mono text-[12px] tabular-nums text-[#ededed]">{inv.grand_total.toFixed(2)}</td>
                      <td className="py-2.5 text-[12px] text-[#a1a1a6]">
                        <span className="inline-flex items-center gap-1.5 capitalize">
                          <span
                            className="h-1.5 w-1.5 rounded-full"
                            style={{ backgroundColor: hasAlert ? "#e5484d" : inv.status === "verified" ? "#4cc38a" : "#e5a93c" }}
                          />
                          {hasAlert ? "Review" : inv.status}
                        </span>
                      </td>
                      <td className="py-2.5 text-right space-x-3">
                        <button
                          type="button"
                          onClick={() => setActive(inv)}
                          className="text-[12px] text-[#ededed] hover:text-[#e5a93c] cursor-pointer"
                        >
                          Open
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(inv.id)}
                          aria-label="Delete invoice"
                          className="text-[#85858b] hover:text-[#e5484d] cursor-pointer align-middle"
                        >
                          <Trash2 className="h-3.5 w-3.5 inline" strokeWidth={1.5} />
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

function Field({
  label,
  value,
  placeholder,
  mono = false,
  onChange,
}: {
  label: string;
  value: string;
  placeholder?: string;
  mono?: boolean;
  onChange: (v: string) => void;
}) {
  return (
    <div className="space-y-1">
      <label className="block text-[12px] text-[#85858b]">{label}</label>
      <input
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className={`w-full h-9 px-3 rounded-lg border border-white/[0.08] bg-[#141415] text-[#ededed] text-[13px] focus:border-[#e5a93c]/60 focus:outline-none ${mono ? "font-mono text-[12px]" : ""}`}
      />
    </div>
  );
}
