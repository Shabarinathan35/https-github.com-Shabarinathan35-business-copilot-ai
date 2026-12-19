"use client";

import { useState } from "react";
import { CheckCircle2, Download, FileSpreadsheet, Upload } from "lucide-react";
import { api } from "@/lib/api";

interface UploadPanelProps {
  token: string;
  onUploaded: () => void;
}

const SAMPLE_PRODUCTS_CSV = `sku,name,price,stock,reorder_level
SKU-101,Wireless Mouse,29.99,12,20
SKU-102,Mechanical Keyboard,89.50,45,15
SKU-103,USB-C Hub,49.00,5,10
SKU-104,27in Monitor,249.00,18,8
`;

const SAMPLE_ORDERS_CSV = `order_id,store,product_sku,quantity,amount,status,order_date
ORD-1001,Downtown,SKU-101,2,59.98,completed,2026-12-01
ORD-1002,Online,SKU-102,1,89.50,completed,2026-12-02
ORD-1003,Downtown,SKU-103,3,147.00,pending,2026-12-04
ORD-1004,Airport,SKU-104,1,249.00,delayed,2026-12-05
ORD-1005,Online,SKU-101,4,119.96,completed,2026-12-06
`;

function downloadCsv(filename: string, content: string) {
  const blob = new Blob([content], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function UploadPanel({ token, onUploaded }: UploadPanelProps) {
  const [ordersMsg, setOrdersMsg] = useState<string | null>(null);
  const [productsMsg, setProductsMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<"orders" | "products" | null>(null);

  async function handleUpload(kind: "orders" | "products", file: File | null) {
    if (!file) return;
    setError(null);
    setBusy(kind);
    try {
      if (kind === "orders") {
        const res = await api.uploadOrders(token, file);
        setOrdersMsg(`Added ${res.added} orders (${res.skipped} skipped or duplicate).`);
      } else {
        const res = await api.uploadProducts(token, file);
        setProductsMsg(`Added ${res.added} products, updated ${res.updated}.`);
      }
      onUploaded();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="space-y-5">
      {error && (
        <div role="alert" className="rounded-xl bg-rose-500/15 border border-rose-400/30 px-4 py-3 text-xs text-rose-200">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div className="rounded-2xl bg-[#130D21]/90 border border-white/15 p-6 shadow-xl space-y-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <FileSpreadsheet className="h-4 w-4 text-purple-300" /> Products Catalog
              </h3>
              <p className="text-xs text-slate-400 mt-1">
                Required: <code className="bg-white/10 text-purple-200 px-1.5 py-0.5 rounded">sku, name</code>.
                Optional: <code className="bg-white/10 text-purple-200 px-1.5 py-0.5 rounded">price, stock, reorder_level</code>.
              </p>
            </div>
            <button
              type="button"
              onClick={() => downloadCsv("sample_products.csv", SAMPLE_PRODUCTS_CSV)}
              className="inline-flex items-center gap-1 text-xs font-semibold text-amber-300 hover:underline shrink-0 cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" /> Sample CSV
            </button>
          </div>

          <label className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-purple-400/35 hover:border-purple-400 bg-white/5 p-7 cursor-pointer transition">
            <Upload className="h-6 w-6 text-purple-300 mb-2" />
            <span className="text-xs font-medium text-slate-200">
              {busy === "products" ? "Ingesting products..." : "Select products .csv or .xlsx (max 10 MB)"}
            </span>
            <input
              type="file"
              accept=".csv,.xlsx,.xls"
              disabled={busy !== null}
              className="hidden"
              onChange={(e) => {
                handleUpload("products", e.target.files?.[0] ?? null);
                e.target.value = "";
              }}
            />
          </label>

          {productsMsg && (
            <p className="text-xs text-emerald-200 bg-emerald-500/15 border border-emerald-400/30 rounded-xl px-3 py-2 flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0" /> {productsMsg}
            </p>
          )}
        </div>

        <div className="rounded-2xl bg-[#130D21]/90 border border-white/15 p-6 shadow-xl space-y-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <FileSpreadsheet className="h-4 w-4 text-amber-300" /> Orders Ledger
              </h3>
              <p className="text-xs text-slate-400 mt-1">
                Required:{" "}
                <code className="bg-white/10 text-amber-200 px-1.5 py-0.5 rounded">
                  order_id, product_sku, amount, order_date
                </code>
              </p>
            </div>
            <button
              type="button"
              onClick={() => downloadCsv("sample_orders.csv", SAMPLE_ORDERS_CSV)}
              className="inline-flex items-center gap-1 text-xs font-semibold text-amber-300 hover:underline shrink-0 cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" /> Sample CSV
            </button>
          </div>

          <label className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-amber-400/35 hover:border-amber-400 bg-white/5 p-7 cursor-pointer transition">
            <Upload className="h-6 w-6 text-amber-300 mb-2" />
            <span className="text-xs font-medium text-slate-200">
              {busy === "orders" ? "Ingesting orders..." : "Select orders .csv or .xlsx (max 10 MB)"}
            </span>
            <input
              type="file"
              accept=".csv,.xlsx,.xls"
              disabled={busy !== null}
              className="hidden"
              onChange={(e) => {
                handleUpload("orders", e.target.files?.[0] ?? null);
                e.target.value = "";
              }}
            />
          </label>

          {ordersMsg && (
            <p className="text-xs text-emerald-200 bg-emerald-500/15 border border-emerald-400/30 rounded-xl px-3 py-2 flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0" /> {ordersMsg}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
