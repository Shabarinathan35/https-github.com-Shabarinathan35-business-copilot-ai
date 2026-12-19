"use client";

import { useState } from "react";
import { AlertTriangle, Clock, DollarSign, Package, ShoppingCart, Sparkles, TrendingUp } from "lucide-react";
import type { InventoryItem, PendingOrder, SalesDashboard } from "@/lib/api";
import { Tilt3DCard } from "@/components/Scene3D";

interface DashboardViewProps {
  sales: SalesDashboard | null;
  inventory: InventoryItem[];
  pending: PendingOrder[];
  loading: boolean;
  onGoToUpload: () => void;
  onGoToAutomap?: () => void;
}

const currency = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 2,
});

export function DashboardView({
  sales,
  inventory,
  pending,
  loading,
  onGoToUpload,
  onGoToAutomap,
}: DashboardViewProps) {
  const [hoveredDay, setHoveredDay] = useState<{ date: string; revenue: number } | null>(null);
  const [hoveredStore, setHoveredStore] = useState<string | null>(null);

  if (loading && !sales) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="h-32 rounded-2xl bg-white border border-slate-200 animate-pulse p-5" />
        ))}
      </div>
    );
  }

  const totalRevenue = sales?.total_revenue ?? 0;
  const orderCount = sales?.orders ?? 0;
  const reorderCount = inventory.length;
  const pendingCount = pending.length;
  const maxStoreRevenue = Math.max(...(sales?.by_store.map((s) => s.revenue) ?? [1]), 1);
  const days = sales?.by_day ?? [];
  const maxDayRevenue = Math.max(...days.map((d) => d.revenue), 1);

  const chartPoints = days
    .map((d, idx) => {
      const x = days.length === 1 ? 160 : (idx / (days.length - 1)) * 320;
      const y = 110 - (d.revenue / maxDayRevenue) * 90;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");

  return (
    <div className="space-y-6">
      {/* 3D KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Tilt3DCard>
          <div className="rounded-2xl bg-gradient-to-br from-slate-900 via-slate-900 to-blue-950 text-white p-5 border border-blue-500/30 shadow-lg">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-blue-300">Total Revenue</span>
              <span className="h-8 w-8 rounded-xl bg-blue-500/20 flex items-center justify-center text-cyan-300">
                <DollarSign className="h-4 w-4" />
              </span>
            </div>
            <p className="mt-3 text-3xl font-bold tabular-nums">{currency.format(totalRevenue)}</p>
            <p className="mt-1 text-xs text-slate-400">Excludes cancelled orders</p>
          </div>
        </Tilt3DCard>

        <Tilt3DCard>
          <div className="rounded-2xl bg-white p-5 border border-slate-200 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Active Orders</span>
              <span className="h-8 w-8 rounded-xl bg-indigo-50 flex items-center justify-center text-indigo-600">
                <ShoppingCart className="h-4 w-4" />
              </span>
            </div>
            <p className="mt-3 text-3xl font-bold tabular-nums text-slate-900">{orderCount}</p>
            <p className="mt-1 text-xs text-slate-500">Across {sales?.by_store.length ?? 0} stores</p>
          </div>
        </Tilt3DCard>

        <Tilt3DCard>
          <div className="rounded-2xl bg-white p-5 border border-amber-200 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-amber-700">Reorder Alerts</span>
              <span className="h-8 w-8 rounded-xl bg-amber-50 flex items-center justify-center text-amber-600">
                <AlertTriangle className="h-4 w-4" />
              </span>
            </div>
            <p className="mt-3 text-3xl font-bold tabular-nums text-amber-600">{reorderCount}</p>
            <p className="mt-1 text-xs text-slate-500">SKUs at or below threshold</p>
          </div>
        </Tilt3DCard>

        <Tilt3DCard>
          <div className="rounded-2xl bg-white p-5 border border-rose-200 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-rose-700">
                Pending / Delayed
              </span>
              <span className="h-8 w-8 rounded-xl bg-rose-50 flex items-center justify-center text-rose-600">
                <Clock className="h-4 w-4" />
              </span>
            </div>
            <p className="mt-3 text-3xl font-bold tabular-nums text-rose-600">{pendingCount}</p>
            <p className="mt-1 text-xs text-slate-500">Orders needing attention</p>
          </div>
        </Tilt3DCard>
      </div>

      {/* Empty State / Quick Callout */}
      {orderCount === 0 && reorderCount === 0 && (
        <div className="rounded-2xl bg-gradient-to-r from-blue-50 via-indigo-50 to-cyan-50 border border-blue-200 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h3 className="text-sm font-bold text-slate-900">Your operational ledger is ready</h3>
            <p className="text-xs text-slate-600 mt-1">
              Upload your orders &amp; products spreadsheets, or launch AI Automapping to map B2B/B2C items to Master Items.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {onGoToAutomap && (
              <button
                type="button"
                onClick={onGoToAutomap}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer"
              >
                <Sparkles className="h-3.5 w-3.5 text-cyan-300" /> AI Automapping
              </button>
            )}
            <button
              type="button"
              onClick={onGoToUpload}
              className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer"
            >
              Upload Data
            </button>
          </div>
        </div>
      )}

      {/* Interactive 3D Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Store Revenue 3D Depth Bars */}
        <Tilt3DCard intensity={4}>
          <div className="rounded-2xl bg-white border border-slate-200 p-6 shadow-sm h-full">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-blue-600" /> Revenue by Store
              </h3>
              <span className="text-xs text-slate-400">Hover bars to inspect</span>
            </div>
            {sales && sales.by_store.length > 0 ? (
              <div className="space-y-3.5">
                {sales.by_store.map((s) => {
                  const pct = Math.max(4, Math.round((s.revenue / maxStoreRevenue) * 100));
                  const active = hoveredStore === s.store;
                  return (
                    <div
                      key={s.store}
                      onMouseEnter={() => setHoveredStore(s.store)}
                      onMouseLeave={() => setHoveredStore(null)}
                      className="space-y-1.5"
                    >
                      <div className="flex justify-between text-xs">
                        <span className="font-semibold text-slate-800">{s.store}</span>
                        <span className="font-mono font-semibold text-slate-900 tabular-nums">
                          {currency.format(s.revenue)}
                        </span>
                      </div>
                      <div className="h-3 w-full rounded-full bg-slate-100 overflow-hidden shadow-inner">
                        <div
                          className={`h-full rounded-full bg-gradient-to-r from-blue-600 via-indigo-500 to-cyan-400 transition-all duration-500 ${
                            active ? "brightness-110 scale-y-105" : ""
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="text-xs text-slate-400 py-8 text-center">No store revenue data yet.</p>
            )}
          </div>
        </Tilt3DCard>

        {/* Interactive Daily Revenue Curve */}
        <Tilt3DCard intensity={4}>
          <div className="rounded-2xl bg-white border border-slate-200 p-6 shadow-sm h-full">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-bold text-slate-900">Daily Revenue Trend</h3>
              <span className="text-xs font-mono text-blue-700 font-semibold">
                {hoveredDay ? `${hoveredDay.date}: ${currency.format(hoveredDay.revenue)}` : `${days.length} days`}
              </span>
            </div>

            {days.length > 0 ? (
              <div className="space-y-3">
                <svg viewBox="0 0 320 120" className="w-full h-36 overflow-visible">
                  <defs>
                    <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#2563EB" stopOpacity="0.35" />
                      <stop offset="100%" stopColor="#2563EB" stopOpacity="0.02" />
                    </linearGradient>
                  </defs>
                  {days.length > 1 && (
                    <>
                      <polygon points={`0,115 ${chartPoints} 320,115`} fill="url(#revGrad)" />
                      <polyline
                        fill="none"
                        stroke="#2563EB"
                        strokeWidth="2.5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        points={chartPoints}
                      />
                    </>
                  )}
                  {days.map((d, idx) => {
                    const cx = days.length === 1 ? 160 : (idx / (days.length - 1)) * 320;
                    const cy = 110 - (d.revenue / maxDayRevenue) * 90;
                    const isHover = hoveredDay?.date === d.date;
                    return (
                      <circle
                        key={d.date}
                        cx={cx}
                        cy={cy}
                        r={isHover ? 6 : 4}
                        className="fill-cyan-500 stroke-white stroke-2 cursor-pointer transition-all"
                        onMouseEnter={() => setHoveredDay(d)}
                        onMouseLeave={() => setHoveredDay(null)}
                      />
                    );
                  })}
                </svg>
                <div className="flex justify-between text-[11px] font-mono text-slate-400">
                  <span>{days[0]?.date}</span>
                  <span>{days[days.length - 1]?.date}</span>
                </div>
              </div>
            ) : (
              <p className="text-xs text-slate-400 py-8 text-center">No daily trend data yet.</p>
            )}
          </div>
        </Tilt3DCard>
      </div>

      {/* Inventory Reorder + Pending Orders */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-2xl bg-white border border-slate-200 p-6 shadow-sm">
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2 mb-4">
            <Package className="h-4 w-4 text-amber-600" /> Inventory Reorder Alerts
          </h3>
          {inventory.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="pb-2 font-semibold">SKU</th>
                    <th className="pb-2 font-semibold">Product</th>
                    <th className="pb-2 font-semibold text-right">Stock</th>
                    <th className="pb-2 font-semibold text-right">Reorder At</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {inventory.map((item) => (
                    <tr key={item.sku} className="hover:bg-slate-50">
                      <td className="py-2.5 font-mono text-slate-700">{item.sku}</td>
                      <td className="py-2.5 font-medium text-slate-900">{item.name}</td>
                      <td className="py-2.5 text-right font-semibold text-amber-600 tabular-nums">{item.stock}</td>
                      <td className="py-2.5 text-right text-slate-500 tabular-nums">{item.reorder_level}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="text-xs text-slate-400 py-6 text-center">All products are above reorder thresholds.</p>
          )}
        </div>

        <div className="rounded-2xl bg-white border border-slate-200 p-6 shadow-sm">
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2 mb-4">
            <Clock className="h-4 w-4 text-rose-600" /> Pending &amp; Delayed Orders
          </h3>
          {pending.length > 0 ? (
            <div className="overflow-x-auto max-h-64 overflow-y-auto">
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="pb-2 font-semibold">Order ID</th>
                    <th className="pb-2 font-semibold">Store</th>
                    <th className="pb-2 font-semibold">Status</th>
                    <th className="pb-2 font-semibold text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {pending.map((o) => (
                    <tr key={o.order_id} className="hover:bg-slate-50">
                      <td className="py-2.5 font-mono text-slate-700">{o.order_id}</td>
                      <td className="py-2.5 text-slate-700">{o.store}</td>
                      <td className="py-2.5">
                        <span
                          className={`inline-flex px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                            o.status === "delayed" ? "bg-rose-100 text-rose-700" : "bg-amber-100 text-amber-800"
                          }`}
                        >
                          {o.status}
                        </span>
                      </td>
                      <td className="py-2.5 text-right font-mono tabular-nums">{currency.format(o.amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="text-xs text-slate-400 py-6 text-center">No pending or delayed orders.</p>
          )}
        </div>
      </div>
    </div>
  );
}
