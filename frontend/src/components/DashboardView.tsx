"use client";

import { AlertTriangle, Clock, DollarSign, Package, ShoppingCart, Store } from "lucide-react";
import type { InventoryItem, PendingOrder, SalesDashboard } from "@/lib/api";

interface DashboardViewProps {
  sales: SalesDashboard | null;
  inventory: InventoryItem[];
  pending: PendingOrder[];
  loading: boolean;
}

const fmtCurrency = (n: number) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 2 }).format(n || 0);

export function DashboardView({ sales, inventory, pending, loading }: DashboardViewProps) {
  if (loading && !sales) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        {[...Array(4)].map((_, i) => (
          <div key={i} className="h-28 rounded-xl bg-white border border-slate-200 animate-pulse" />
        ))}
      </div>
    );
  }

  const maxStoreRev = Math.max(...(sales?.by_store.map((s) => s.revenue) ?? [0]), 1);
  const maxDayRev = Math.max(...(sales?.by_day.map((d) => d.revenue) ?? [0]), 1);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard
          title="Total Revenue"
          value={fmtCurrency(sales?.total_revenue ?? 0)}
          sub="Excludes cancelled orders"
          icon={<DollarSign className="h-5 w-5 text-emerald-600" />}
          accent="bg-emerald-50"
        />
        <KpiCard
          title="Total Orders"
          value={String(sales?.orders ?? 0)}
          sub="Active & completed"
          icon={<ShoppingCart className="h-5 w-5 text-indigo-600" />}
          accent="bg-indigo-50"
        />
        <KpiCard
          title="Low Stock SKUs"
          value={String(inventory.length)}
          sub="At or below reorder level"
          icon={<AlertTriangle className="h-5 w-5 text-amber-600" />}
          accent="bg-amber-50"
        />
        <KpiCard
          title="Pending / Delayed"
          value={String(pending.length)}
          sub="Orders needing attention"
          icon={<Clock className="h-5 w-5 text-rose-600" />}
          accent="bg-rose-50"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-xl bg-white border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
              <Store className="h-4 w-4 text-indigo-600" /> Revenue by Store
            </h3>
            <span className="text-xs text-slate-400">SQL-only ($0 AI cost)</span>
          </div>
          {!sales || sales.by_store.length === 0 ? (
            <p className="text-sm text-slate-500 py-8 text-center">No store revenue data yet. Upload orders CSV/Excel.</p>
          ) : (
            <div className="space-y-3">
              {sales.by_store.map((item) => (
                <div key={item.store}>
                  <div className="flex justify-between text-xs font-medium text-slate-700 mb-1">
                    <span>{item.store}</span>
                    <span>{fmtCurrency(item.revenue)}</span>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-indigo-600 transition-all"
                      style={{ width: `${Math.max((item.revenue / maxStoreRev) * 100, 3)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-xl bg-white border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold text-slate-900">Daily Revenue Trend</h3>
            <span className="text-xs text-slate-400">{sales?.by_day.length ?? 0} days</span>
          </div>
          {!sales || sales.by_day.length === 0 ? (
            <p className="text-sm text-slate-500 py-8 text-center">No daily order data yet.</p>
          ) : (
            <div className="flex items-end gap-2 h-44 pt-4 overflow-x-auto">
              {sales.by_day.slice(-14).map((d) => {
                const pct = Math.max((d.revenue / maxDayRev) * 100, 6);
                return (
                  <div key={d.date} className="flex-1 min-w-[36px] flex flex-col items-center gap-1 h-full justify-end">
                    <span className="text-[10px] text-slate-500 font-medium">${Math.round(d.revenue)}</span>
                    <div
                      className="w-full max-w-[32px] rounded-t-md bg-emerald-500 hover:bg-emerald-600 transition-all"
                      style={{ height: `${pct}%` }}
                      title={`${d.date}: ${fmtCurrency(d.revenue)}`}
                    />
                    <span className="text-[10px] text-slate-400 truncate max-w-full">{d.date.slice(5)}</span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-xl bg-white border border-slate-200 p-5 shadow-sm overflow-hidden">
          <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2 mb-4">
            <Package className="h-4 w-4 text-amber-600" /> Inventory Reorder Alerts
          </h3>
          {inventory.length === 0 ? (
            <p className="text-sm text-slate-500 py-6 text-center">All products are above reorder levels.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 text-slate-500 uppercase">
                  <tr>
                    <th className="py-2 pr-3">SKU</th>
                    <th className="py-2 pr-3">Product</th>
                    <th className="py-2 pr-3 text-right">Stock</th>
                    <th className="py-2 text-right">Reorder At</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {inventory.map((item) => (
                    <tr key={item.sku}>
                      <td className="py-2.5 pr-3 font-mono text-slate-700">{item.sku}</td>
                      <td className="py-2.5 pr-3 font-medium text-slate-900">{item.name}</td>
                      <td className="py-2.5 pr-3 text-right font-semibold text-rose-600">{item.stock}</td>
                      <td className="py-2.5 text-right text-slate-600">{item.reorder_level}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="rounded-xl bg-white border border-slate-200 p-5 shadow-sm overflow-hidden">
          <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2 mb-4">
            <Clock className="h-4 w-4 text-rose-600" /> Pending &amp; Delayed Orders
          </h3>
          {pending.length === 0 ? (
            <p className="text-sm text-slate-500 py-6 text-center">No pending or delayed orders.</p>
          ) : (
            <div className="overflow-x-auto max-h-72">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 text-slate-500 uppercase">
                  <tr>
                    <th className="py-2 pr-3">Order ID</th>
                    <th className="py-2 pr-3">Store</th>
                    <th className="py-2 pr-3">Status</th>
                    <th className="py-2 pr-3 text-right">Amount</th>
                    <th className="py-2 text-right">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {pending.map((o) => (
                    <tr key={o.order_id}>
                      <td className="py-2.5 pr-3 font-mono text-slate-700">{o.order_id}</td>
                      <td className="py-2.5 pr-3 text-slate-700">{o.store}</td>
                      <td className="py-2.5 pr-3">
                        <span
                          className={`inline-flex px-2 py-0.5 rounded-full text-[11px] font-medium ${
                            o.status === "delayed"
                              ? "bg-rose-100 text-rose-700"
                              : "bg-amber-100 text-amber-700"
                          }`}
                        >
                          {o.status}
                        </span>
                      </td>
                      <td className="py-2.5 pr-3 text-right font-medium text-slate-900">
                        {fmtCurrency(o.amount)}
                      </td>
                      <td className="py-2.5 text-right text-slate-500">{o.order_date}</td>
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

function KpiCard({
  title,
  value,
  sub,
  icon,
  accent,
}: {
  title: string;
  value: string;
  sub: string;
  icon: React.ReactNode;
  accent: string;
}) {
  return (
    <div className="rounded-xl bg-white border border-slate-200 p-5 shadow-sm flex items-start justify-between">
      <div>
        <p className="text-xs font-medium text-slate-500">{title}</p>
        <p className="text-2xl font-bold text-slate-900 mt-1">{value}</p>
        <p className="text-[11px] text-slate-400 mt-1">{sub}</p>
      </div>
      <div className={`h-10 w-10 rounded-lg ${accent} flex items-center justify-center`}>{icon}</div>
    </div>
  );
}
