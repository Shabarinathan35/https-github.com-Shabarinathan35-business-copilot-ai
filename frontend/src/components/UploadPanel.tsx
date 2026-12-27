"use client";

import { useState } from "react";
import { Check, Download, FileSpreadsheet, Upload } from "lucide-react";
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
        setOrdersMsg(`Added ${res.added} orders (${res.skipped} skipped or duplicate)`);
      } else {
        const res = await api.uploadProducts(token, file);
        setProductsMsg(`Added ${res.added} products, updated ${res.updated}`);
      }
      onUploaded();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-[28px] font-medium tracking-[-0.02em] text-[#ededed]">Data upload</h1>
        <p className="text-[13px] text-[#85858b] mt-1">
          Import product catalog and order ledger CSV or Excel files for dashboard analytics and Copilot queries
        </p>
      </div>

      {error && (
        <div role="alert" className="rounded-lg bg-[#e5484d]/10 border border-[#e5484d]/25 px-4 py-3 text-[13px] text-[#f59c9f]">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div className="rounded-2xl bg-[#19191b] border border-white/[0.08] p-6 space-y-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="text-[14px] font-medium text-[#ededed] flex items-center gap-2">
                <FileSpreadsheet className="h-4 w-4 text-[#85858b]" strokeWidth={1.5} />
                Products catalog
              </h2>
              <p className="text-[12px] text-[#85858b] mt-1">
                Required: <code className="bg-[#141415] border border-white/[0.08] text-[#a1a1a6] px-1.5 py-0.5 rounded">sku, name</code>
              </p>
            </div>
            <button
              type="button"
              onClick={() => downloadCsv("sample_products.csv", SAMPLE_PRODUCTS_CSV)}
              className="inline-flex items-center gap-1.5 text-[12px] text-[#a1a1a6] hover:text-[#e5a93c] shrink-0 cursor-pointer transition-colors"
            >
              <Download className="h-3.5 w-3.5" strokeWidth={1.5} />
              Sample CSV
            </button>
          </div>

          <label className="flex flex-col items-center justify-center rounded-xl border border-dashed border-white/[0.14] hover:border-[#e5a93c]/60 bg-[#141415] p-8 cursor-pointer transition-colors">
            <Upload className="h-5 w-5 text-[#85858b] mb-2" strokeWidth={1.5} />
            <span className="text-[13px] text-[#ededed]">
              {busy === "products" ? "Importing products" : "Select products CSV or Excel"}
            </span>
            <span className="text-[12px] text-[#85858b] mt-0.5">Maximum 10 MB</span>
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
            <p className="text-[12px] text-[#7ed9ac] bg-[#4cc38a]/10 border border-[#4cc38a]/25 rounded-lg px-3 py-2 flex items-center gap-2">
              <Check className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
              {productsMsg}
            </p>
          )}
        </div>

        <div className="rounded-2xl bg-[#19191b] border border-white/[0.08] p-6 space-y-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="text-[14px] font-medium text-[#ededed] flex items-center gap-2">
                <FileSpreadsheet className="h-4 w-4 text-[#85858b]" strokeWidth={1.5} />
                Orders ledger
              </h2>
              <p className="text-[12px] text-[#85858b] mt-1">
                Required:{" "}
                <code className="bg-[#141415] border border-white/[0.08] text-[#a1a1a6] px-1.5 py-0.5 rounded">
                  order_id, product_sku, amount, order_date
                </code>
              </p>
            </div>
            <button
              type="button"
              onClick={() => downloadCsv("sample_orders.csv", SAMPLE_ORDERS_CSV)}
              className="inline-flex items-center gap-1.5 text-[12px] text-[#a1a1a6] hover:text-[#e5a93c] shrink-0 cursor-pointer transition-colors"
            >
              <Download className="h-3.5 w-3.5" strokeWidth={1.5} />
              Sample CSV
            </button>
          </div>

          <label className="flex flex-col items-center justify-center rounded-xl border border-dashed border-white/[0.14] hover:border-[#e5a93c]/60 bg-[#141415] p-8 cursor-pointer transition-colors">
            <Upload className="h-5 w-5 text-[#85858b] mb-2" strokeWidth={1.5} />
            <span className="text-[13px] text-[#ededed]">
              {busy === "orders" ? "Importing orders" : "Select orders CSV or Excel"}
            </span>
            <span className="text-[12px] text-[#85858b] mt-0.5">Maximum 10 MB</span>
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
            <p className="text-[12px] text-[#7ed9ac] bg-[#4cc38a]/10 border border-[#4cc38a]/25 rounded-lg px-3 py-2 flex items-center gap-2">
              <Check className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
              {ordersMsg}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
