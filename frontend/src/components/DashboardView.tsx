"use client";

import { useMemo, useState } from "react";
import { AlertTriangle, Clock, DollarSign, Package, Search, ShoppingCart, Store } from "lucide-react";
import type { InventoryItem, PendingOrder, SalesDashboard } from "@/lib/api";

interface DashboardViewProps {
  sales: SalesDashboard | null;
  inventory: InventoryItem[];
  pending: PendingOrder[];
  loading: boolean;
  onGoUpload: () => void;
}

const fmtCurrency = (n: number) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 2 }).format(n || 0);

export function DashboardView({ sales, inventory, pending, loading, onGoUpload }: DashboardViewProps) {
  const [hoveredDay, setHoveredDay] = useState<{ date: string; revenue: number } | null>(null);
  const [selectedStore, setSelectedStore] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<"all" | "pending" | "delayed">("all");
  const [orderQuery, setOrderQuery] = useState("");

  const filteredPending = useMemo(() => {
    return pending.filter((o) => {
      if (selectedStore !== "all" && o.store !== selectedStore) return false;
      if (statusFilter !== "all" && o.status !== statusFilter) return false;
      if (orderQuery.trim()) {
        const q = orderQuery.trim().toLowerCase();
        return o.order_id.toLowerCase().includes(q) || o.store.toLowerCase().includes(q);
      }
      return true;
    });
  }, [pending, selectedStore, statusFilter, orderQuery]);

  if (loading && !sales) {
    return (
      <div className="space-y-4">
        <div className="h-24 rounded-xl bg-white border border-[#DBEAFE] animate-pulse" />
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-8 h-72 rounded-xl bg-white border border-[#DBEAFE] animate-pulse" />
          <div className="lg:col-span-4 h-72 rounded-xl bg-white border border-[#DBEAFE] animate-pulse" />
        </div>
      </div>
    );
  }

  const hasData = (sales?.orders ?? 0) > 0 || inventory.length > 0;
  const maxStoreRev = Math.max(...(sales?.by_store.map((s) => s.revenue) ?? [0]), 1);
  const days = sales?.by_day.slice(-14) ?? [];
  const maxDayRev = Math.max(...days.map((d) => d.revenue), 1);

  return (
    <div className="space-y-5">
      {!hasData && (
        <div className="rounded-xl border border-dashed border-[#3B82F6] bg-[#EFF6FF] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-sm font-semibold text-[#1E3A8A]">Your workspace ledger is empty</h2>
            <p className="text-xs text-[#475569] mt-0.5">
              Upload a CSV or Excel file (or download our sample templates) to populate revenue, reorder alerts, and AI
              queries.
            </p>
          </div>
          <button
            type="button"
            onClick={onGoUpload}
            className="px-4 py-2 rounded-lg bg-[#1E40AF] hover:bg-[#1E3A8A] text-white text-xs font-medium shrink-0 cursor-pointer transition"
          >
            Upload Sample Data
          </button>
        </div>
      )}

      {/* Unified hairline KPI ledger */}
      <div className="rounded-xl bg-white border border-[#DBEAFE] grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-[#DBEAFE]">
        <MetricCell
          label="Total Revenue"
          value={fmtCurrency(sales?.total_revenue ?? 0)}
          note="Excludes cancelled orders"
          icon={<DollarSign className="h-4 w-4 text-[#1E40AF]" />}
        />
        <MetricCell
          label="Active Orders"
          value={String(sales?.orders ?? 0)}
          note={`${sales?.by_store.length ?? 0} active stores`}
          icon={<ShoppingCart className="h-4 w-4 text-[#3B82F6]" />}
        />
        <MetricCell
          label="Reorder Alerts"
          value={String(inventory.length)}
          note="SKUs at or below threshold"
          highlight={inventory.length > 0 ? "amber" : undefined}
          icon={<AlertTriangle className="h-4 w-4 text-[#D97706]" />}
        />
        <MetricCell
          label="Pending & Delayed"
          value={String(pending.length)}
          note="Orders awaiting fulfillment"
          highlight={pending.some((o) => o.status === "delayed") ? "red" : undefined}
          icon={<Clock className="h-4 w-4 text-[#DC2626]" />}
        />
      </div>

      {/* Asymmetric analytics grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-8 rounded-xl bg-white border border-[#DBEAFE] p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div>
              <h3 className="text-sm font-semibold text-[#0F172A]">Daily Revenue Trend</h3>
              <p className="text-xs text-[#475569]">
                {hoveredDay
                  ? `${hoveredDay.date}: ${fmtCurrency(hoveredDay.revenue)}`
                  : `Last ${days.length} recorded days`}
              </p>
            </div>
            <span className="text-xs font-mono px-2 py-0.5 rounded bg-[#E9EEF6] text-[#1E3A8A]">
              SQL-only • $0 cost
            </span>
          </div>

          {days.length === 0 ? (
            <div className="h-52 flex items-center justify-center text-xs text-[#475569]">
              No daily order records yet.
            </div>
          ) : (
            <div className="h-52 flex items-end gap-2 pt-6 pb-1 border-b border-slate-100">
              {days.map((d) => {
                const heightPct = Math.max((d.revenue / maxDayRev) * 100, 6);
                const isHovered = hoveredDay?.date === d.date;
                return (
                  <button
                    key={d.date}
                    type="button"
                    onMouseEnter={() => setHoveredDay(d)}
                    onMouseLeave={() => setHoveredDay(null)}
                    onFocus={() => setHoveredDay(d)}
                    onBlur={() => setHoveredDay(null)}
                    className="flex-1 min-w-[28px] h-full flex flex-col items-center justify-end gap-1.5 group cursor-pointer focus:outline-none"
                    aria-label={`${d.date}: ${fmtCurrency(d.revenue)}`}
                  >
                    <span
                      className={`text-[10px] font-mono tabular-nums transition-opacity ${
                        isHovered ? "opacity-100 text-[#1E40AF] font-semibold" : "opacity-0 group-hover:opacity-100 text-[#475569]"
                      }`}
                    >
                      ${Math.round(d.revenue)}
                    </span>
                    <div
                      className={`w-full max-w-[34px] rounded-t transition-colors ${
                        isHovered ? "bg-[#D97706]" : "bg-[#1E40AF] group-hover:bg-[#3B82F6]"
                      }`}
                      style={{ height: `${heightPct}%` }}
                    />
                    <span className="text-[10px] font-mono text-[#475569]">{d.date.slice(5)}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="lg:col-span-4 rounded-xl bg-white border border-[#DBEAFE] p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold text-[#0F172A] flex items-center gap-2">
              <Store className="h-4 w-4 text-[#1E40AF]" /> Revenue by Store
            </h3>
            {selectedStore !== "all" && (
              <button
                type="button"
                onClick={() => setSelectedStore("all")}
                className="text-xs text-[#1E40AF] hover:underline cursor-pointer"
              >
                Reset
              </button>
            )}
          </div>

          {!sales || sales.by_store.length === 0 ? (
            <p className="text-xs text-[#475569] py-12 text-center">No store breakdown available.</p>
          ) : (
            <div className="space-y-3">
              {sales.by_store.map((item) => {
                const active = selectedStore === item.store;
                return (
                  <button
                    key={item.store}
                    type="button"
                    onClick={() => setSelectedStore(active ? "all" : item.store)}
                    className={`w-full text-left p-2 rounded-lg transition cursor-pointer ${
                      active ? "bg-[#EFF6FF] ring-1 ring-[#1E40AF]" : "hover:bg-[#F8FAFC]"
                    }`}
                  >
                    <div className="flex justify-between text-xs font-medium text-[#0F172A] mb-1.5">
                      <span>{item.store}</span>
                      <span className="font-mono tabular-nums">{fmtCurrency(item.revenue)}</span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-[#E9EEF6] overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${active ? "bg-[#D97706]" : "bg-[#1E40AF]"}`}
                        style={{ width: `${Math.max((item.revenue / maxStoreRev) * 100, 4)}%` }}
                      />
                    </div>
                  </button>
                );
              })}
              <p className="text-[11px] text-[#475569] pt-1">Click a store to filter pending orders below.</p>
            </div>
          )}
        </div>
      </div>

      {/* Operational tables */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-5 rounded-xl bg-white border border-[#DBEAFE] p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold text-[#0F172A] flex items-center gap-2">
              <Package className="h-4 w-4 text-[#D97706]" /> Inventory Reorder Ledger
            </h3>
            <span className="text-xs font-mono text-[#475569]">{inventory.length} flagged</span>
          </div>
          {inventory.length === 0 ? (
            <p className="text-xs text-[#475569] py-8 text-center">All products are above reorder thresholds.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#DBEAFE] text-[#475569]">
                  <tr>
                    <th className="py-2 pr-3 font-medium">SKU</th>
                    <th className="py-2 pr-3 font-medium">Product</th>
                    <th className="py-2 pr-3 text-right font-medium">Stock</th>
                    <th className="py-2 text-right font-medium">Threshold</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {inventory.map((item) => (
                    <tr key={item.sku} className="hover:bg-[#F8FAFC]">
                      <td className="py-2.5 pr-3 font-mono text-[#1E3A8A]">{item.sku}</td>
                      <td className="py-2.5 pr-3 font-medium text-[#0F172A]">{item.name}</td>
                      <td className="py-2.5 pr-3 text-right font-mono tabular-nums font-semibold text-[#DC2626]">
                        {item.stock}
                      </td>
                      <td className="py-2.5 text-right font-mono tabular-nums text-[#475569]">{item.reorder_level}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="lg:col-span-7 rounded-xl bg-white border border-[#DBEAFE] p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <h3 className="text-sm font-semibold text-[#0F172A] flex items-center gap-2">
              <Clock className="h-4 w-4 text-[#DC2626]" /> Pending &amp; Delayed Orders
              {selectedStore !== "all" && (
                <span className="text-xs font-normal text-[#1E40AF]">({selectedStore})</span>
              )}
            </h3>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-2" />
                <input
                  type="text"
                  value={orderQuery}
                  onChange={(e) => setOrderQuery(e.target.value)}
                  placeholder="Filter ID or store..."
                  className="pl-7 pr-2.5 py-1 text-xs border border-slate-300 rounded-md focus:border-[#1E40AF] focus:outline-none w-36"
                />
              </div>
              <div className="inline-flex rounded-md bg-[#E9EEF6] p-0.5 text-xs">
                {(["all", "pending", "delayed"] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setStatusFilter(st)}
                    className={`px-2.5 py-1 rounded capitalize cursor-pointer transition ${
                      statusFilter === st ? "bg-white text-[#1E40AF] font-medium" : "text-[#475569] hover:text-[#0F172A]"
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {filteredPending.length === 0 ? (
            <p className="text-xs text-[#475569] py-8 text-center">No matching pending or delayed orders.</p>
          ) : (
            <div className="overflow-x-auto max-h-72">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#DBEAFE] text-[#475569]">
                  <tr>
                    <th className="py-2 pr-3 font-medium">Order ID</th>
                    <th className="py-2 pr-3 font-medium">Store</th>
                    <th className="py-2 pr-3 font-medium">Status</th>
                    <th className="py-2 pr-3 text-right font-medium">Amount</th>
                    <th className="py-2 text-right font-medium">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredPending.map((o) => (
                    <tr key={o.order_id} className="hover:bg-[#F8FAFC]">
                      <td className="py-2.5 pr-3 font-mono text-[#1E3A8A]">{o.order_id}</td>
                      <td className="py-2.5 pr-3 text-[#0F172A]">{o.store}</td>
                      <td className="py-2.5 pr-3">
                        <span
                          className={`inline-flex px-2 py-0.5 rounded-full text-[11px] font-medium ${
                            o.status === "delayed"
                              ? "bg-red-50 text-[#DC2626] border border-red-200"
                              : "bg-amber-50 text-[#D97706] border border-amber-200"
                          }`}
                        >
                          {o.status}
                        </span>
                      </td>
                      <td className="py-2.5 pr-3 text-right font-mono tabular-nums font-medium text-[#0F172A]">
                        {fmtCurrency(o.amount)}
                      </td>
                      <td className="py-2.5 text-right font-mono text-[#475569]">{o.order_date}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function MetricCell({
  label,
  value,
  note,
  icon,
  highlight,
}: {
  label: string;
  value: string;
  note: string;
  icon: React.ReactNode;
  highlight?: "amber" | "red";
}) {
  const valColor =
    highlight === "red"
      ? "text-[#DC2626]"
      : highlight === "amber"
        ? "text-[#D97706]"
        : "text-[#0F172A]";
  return (
    <div className="p-4 sm:p-5 flex items-start justify-between gap-3">
      <div>
        <p className="text-xs font-medium text-[#475569]">{label}</p>
        <p className={`text-2xl font-semibold tabular-nums mt-1 ${valColor}`}>{value}</p>
        <p className="text-[11px] text-[#475569] mt-1">{note}</p>
      </div>
      <div className="h-8 w-8 rounded-lg bg-[#E9EEF6] flex items-center justify-center shrink-0">{icon}</div>
    </div>
  );
}
