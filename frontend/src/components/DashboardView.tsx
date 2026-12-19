"use client";

import { useState } from "react";
import { AlertTriangle, Clock, DollarSign, Layers, Package, ShoppingCart, Sparkles, TrendingUp, Upload } from "lucide-react";
import type { InventoryItem, PendingOrder, SalesDashboard } from "@/lib/api";
import { Tilt3DCard } from "@/components/Scene3D";
import { useBrandTheme } from "@/lib/theme";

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
  const { brandTheme } = useBrandTheme();
  const [hoveredDay, setHoveredDay] = useState<{ date: string; revenue: number } | null>(null);
  const [hoveredStore, setHoveredStore] = useState<string | null>(null);

  if (loading && !sales) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="h-40 rounded-2xl bg-white/5 border border-white/10 animate-pulse p-5" />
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
      const y = 110 - (d.revenue / maxDayRevenue) * 85;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");

  return (
    <div className="space-y-6">
      {/* 4 Glowing 3D KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Tilt3DCard intensity={7}>
          <div className="rounded-2xl bg-gradient-to-br from-[#19112B] via-[#130D21] to-[#1D132B] p-5 border border-purple-400/40 shadow-[0_0_30px_-8px_rgba(168,85,247,0.45)] h-full flex flex-col justify-between">
            <div className="flex items-start justify-between">
              <div>
                <span className="text-[11px] font-semibold uppercase tracking-wider text-purple-300">Total Revenue</span>
                <p className="mt-2 text-2xl sm:text-3xl font-bold tabular-nums text-white">
                  {currency.format(totalRevenue)}
                </p>
              </div>
              <span className="h-11 w-11 rounded-2xl bg-gradient-to-br from-purple-500/30 to-amber-400/30 border border-amber-300/30 flex items-center justify-center text-amber-300 shadow-inner">
                <DollarSign className="h-5 w-5" />
              </span>
            </div>
            <div className="mt-4 space-y-2">
              <p className="text-[11px] text-slate-400">Excludes cancelled orders</p>
              <svg viewBox="0 0 180 28" className="w-full h-7 overflow-visible">
                <defs>
                  <linearGradient id="miniSpark" x1="0" y1="0" x2="1" y2="0">
                    <stop offset="0%" stopColor="#A855F7" />
                    <stop offset="100%" stopColor="#F59E0B" />
                  </linearGradient>
                </defs>
                <path
                  d="M0,24 Q30,22 55,14 T115,16 T175,4"
                  fill="none"
                  stroke="url(#miniSpark)"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                />
                <circle cx="175" cy="4" r="3" fill="#FDE68A" />
              </svg>
            </div>
          </div>
        </Tilt3DCard>

        <Tilt3DCard intensity={7}>
          <div className="rounded-2xl bg-[#130D21]/90 p-5 border border-white/15 shadow-xl h-full flex flex-col justify-between">
            <div className="flex items-start justify-between">
              <div>
                <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Active Orders</span>
                <p className="mt-2 text-2xl sm:text-3xl font-bold tabular-nums text-white">{orderCount}</p>
              </div>
              <span className="h-11 w-11 rounded-2xl bg-purple-500/20 border border-purple-400/30 flex items-center justify-center text-purple-300">
                <ShoppingCart className="h-5 w-5" />
              </span>
            </div>
            <div className="mt-4 flex items-center justify-between text-[11px] text-slate-400">
              <span>Across {sales?.by_store.length ?? 0} stores</span>
              <span className="px-2 py-0.5 rounded-full bg-purple-500/20 border border-purple-400/30 text-purple-200 font-semibold">
                Live Sync
              </span>
            </div>
          </div>
        </Tilt3DCard>

        <Tilt3DCard intensity={7}>
          <div className="rounded-2xl bg-[#130D21]/90 p-5 border border-amber-400/25 shadow-xl h-full flex flex-col justify-between">
            <div className="flex items-start justify-between">
              <div>
                <span className="text-[11px] font-semibold uppercase tracking-wider text-amber-300">Reorder Alerts</span>
                <p className="mt-2 text-2xl sm:text-3xl font-bold tabular-nums text-amber-300">{reorderCount} SKUs</p>
              </div>
              <span className="h-11 w-11 rounded-2xl bg-amber-500/15 border border-amber-400/30 flex items-center justify-center text-amber-300">
                <AlertTriangle className="h-5 w-5" />
              </span>
            </div>
            <div className="mt-4 space-y-1.5">
              <div className="flex justify-between text-[11px] text-slate-400">
                <span>Threshold monitor</span>
                <span>{reorderCount > 0 ? "Action needed" : "Healthy"}</span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-amber-400 to-rose-500"
                  style={{ width: `${Math.min(100, Math.max(12, reorderCount * 12))}%` }}
                />
              </div>
            </div>
          </div>
        </Tilt3DCard>

        <Tilt3DCard intensity={7}>
          <div className="rounded-2xl bg-[#130D21]/90 p-5 border border-rose-400/25 shadow-xl h-full flex flex-col justify-between">
            <div className="flex items-start justify-between">
              <div>
                <span className="text-[11px] font-semibold uppercase tracking-wider text-rose-300">
                  Pending / Delayed
                </span>
                <p className="mt-2 text-2xl sm:text-3xl font-bold tabular-nums text-rose-300">{pendingCount} Orders</p>
              </div>
              <span className="h-11 w-11 rounded-2xl bg-rose-500/15 border border-rose-400/30 flex items-center justify-center text-rose-300">
                <Clock className="h-5 w-5" />
              </span>
            </div>
            <div className="mt-4 space-y-1.5">
              <div className="flex justify-between text-[11px] text-slate-400">
                <span>Fulfillment queue</span>
                <span>{pendingCount > 0 ? "In progress" : "All clear"}</span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-rose-500 to-amber-400"
                  style={{ width: `${Math.min(100, Math.max(10, pendingCount * 15))}%` }}
                />
              </div>
            </div>
          </div>
        </Tilt3DCard>
      </div>

      {/* Operational Ledger Action Banner */}
      <div className="rounded-2xl bg-gradient-to-r from-[#171026] via-[#130D21] to-[#1A1128] border border-white/15 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-lg">
        <div>
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-amber-300" /> Your operational ledger is active
          </h3>
          <p className="text-xs text-slate-300 mt-1">
            Upload orders &amp; products spreadsheets, or launch AI Automapping to map B2B/B2C items to Master Items.
          </p>
        </div>
        <div className="flex items-center gap-2.5 shrink-0">
          {onGoToAutomap && (
            <button
              type="button"
              onClick={onGoToAutomap}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl ${brandTheme.gradientBtn} hover:brightness-110 text-white text-xs font-semibold cursor-pointer shadow-lg`}
            >
              <Layers className="h-3.5 w-3.5" /> AI Automapping
            </button>
          )}
          <button
            type="button"
            onClick={onGoToUpload}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-white text-xs font-semibold cursor-pointer"
          >
            <Upload className="h-3.5 w-3.5 text-purple-300" /> Upload Data
          </button>
        </div>
      </div>

      {/* Interactive 3D Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Revenue by Store — Glowing Vertical Gradient Bars */}
        <Tilt3DCard intensity={4}>
          <div className="rounded-2xl bg-[#130D21]/90 border border-white/15 p-6 shadow-xl h-full">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-purple-300" /> Revenue by Store
              </h3>
              <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-white/5 border border-white/10 text-slate-300">
                {hoveredStore ? hoveredStore : `${sales?.by_store.length ?? 0} Stores`}
              </span>
            </div>

            {sales && sales.by_store.length > 0 ? (
              <div className="h-48 flex items-end justify-around gap-3 pt-6 px-2">
                {sales.by_store.map((s) => {
                  const pct = Math.max(12, Math.round((s.revenue / maxStoreRevenue) * 100));
                  const active = hoveredStore === s.store;
                  return (
                    <div
                      key={s.store}
                      onMouseEnter={() => setHoveredStore(`${s.store}: ${currency.format(s.revenue)}`)}
                      onMouseLeave={() => setHoveredStore(null)}
                      className="flex-1 flex flex-col items-center gap-2 h-full justify-end group cursor-pointer"
                    >
                      <span className="text-[11px] font-mono text-amber-200 tabular-nums">
                        {currency.format(s.revenue)}
                      </span>
                      <div
                        className={`w-full max-w-[54px] rounded-t-xl bg-gradient-to-t from-purple-700 via-fuchsia-500 to-amber-300 transition-all duration-300 shadow-[0_0_20px_-4px_rgba(168,85,247,0.5)] ${
                          active ? "brightness-125 scale-x-105" : "opacity-90"
                        }`}
                        style={{ height: `${pct}%` }}
                      />
                      <span className="text-[11px] text-slate-300 truncate max-w-full">{s.store}</span>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="text-xs text-slate-400 py-14 text-center">No store revenue data yet.</p>
            )}
          </div>
        </Tilt3DCard>

        {/* Daily Revenue Trend — Glowing Purple/Gold Area Curve */}
        <Tilt3DCard intensity={4}>
          <div className="rounded-2xl bg-[#130D21]/90 border border-white/15 p-6 shadow-xl h-full">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-sm font-bold text-white">Daily Revenue Trend</h3>
              <span className="text-xs font-mono text-amber-300 font-semibold">
                {hoveredDay ? `${hoveredDay.date}: ${currency.format(hoveredDay.revenue)}` : `${days.length} days`}
              </span>
            </div>

            {days.length > 0 ? (
              <div className="space-y-3">
                <svg viewBox="0 0 320 120" className="w-full h-40 overflow-visible">
                  <defs>
                    <linearGradient id="amethystArea" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#A855F7" stopOpacity="0.45" />
                      <stop offset="100%" stopColor="#A855F7" stopOpacity="0.02" />
                    </linearGradient>
                    <linearGradient id="amethystStroke" x1="0" y1="0" x2="1" y2="0">
                      <stop offset="0%" stopColor="#6366F1" />
                      <stop offset="60%" stopColor="#C084FC" />
                      <stop offset="100%" stopColor="#F59E0B" />
                    </linearGradient>
                  </defs>
                  {days.length > 1 && (
                    <>
                      <polygon points={`0,115 ${chartPoints} 320,115`} fill="url(#amethystArea)" />
                      <polyline
                        fill="none"
                        stroke="url(#amethystStroke)"
                        strokeWidth="2.8"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        points={chartPoints}
                      />
                    </>
                  )}
                  {days.map((d, idx) => {
                    const cx = days.length === 1 ? 160 : (idx / (days.length - 1)) * 320;
                    const cy = 110 - (d.revenue / maxDayRevenue) * 85;
                    const isHover = hoveredDay?.date === d.date;
                    return (
                      <circle
                        key={d.date}
                        cx={cx}
                        cy={cy}
                        r={isHover ? 6 : 4}
                        className="fill-amber-300 stroke-[#130D21] stroke-2 cursor-pointer transition-all"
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
              <p className="text-xs text-slate-400 py-14 text-center">No daily trend data yet.</p>
            )}
          </div>
        </Tilt3DCard>
      </div>

      {/* Inventory Reorder + Pending Orders */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-2xl bg-[#130D21]/90 border border-white/15 p-6 shadow-xl">
          <h3 className="text-sm font-bold text-white flex items-center gap-2 mb-4">
            <Package className="h-4 w-4 text-amber-300" /> Inventory Reorder Alerts
          </h3>
          {inventory.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="border-b border-white/10 text-slate-400">
                    <th className="pb-2 font-semibold">SKU</th>
                    <th className="pb-2 font-semibold">Product</th>
                    <th className="pb-2 font-semibold text-right">Stock</th>
                    <th className="pb-2 font-semibold text-right">Reorder At</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10">
                  {inventory.map((item) => (
                    <tr key={item.sku} className="hover:bg-white/5">
                      <td className="py-2.5 font-mono text-purple-300">{item.sku}</td>
                      <td className="py-2.5 font-medium text-white">{item.name}</td>
                      <td className="py-2.5 text-right font-semibold text-amber-300 tabular-nums">{item.stock}</td>
                      <td className="py-2.5 text-right text-slate-400 tabular-nums">{item.reorder_level}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="text-xs text-slate-400 py-6 text-center">All products are above reorder thresholds.</p>
          )}
        </div>

        <div className="rounded-2xl bg-[#130D21]/90 border border-white/15 p-6 shadow-xl">
          <h3 className="text-sm font-bold text-white flex items-center gap-2 mb-4">
            <Clock className="h-4 w-4 text-rose-300" /> Pending &amp; Delayed Orders
          </h3>
          {pending.length > 0 ? (
            <div className="overflow-x-auto max-h-64 overflow-y-auto">
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="border-b border-white/10 text-slate-400">
                    <th className="pb-2 font-semibold">Order ID</th>
                    <th className="pb-2 font-semibold">Store</th>
                    <th className="pb-2 font-semibold">Status</th>
                    <th className="pb-2 font-semibold text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10">
                  {pending.map((o) => (
                    <tr key={o.order_id} className="hover:bg-white/5">
                      <td className="py-2.5 font-mono text-purple-300">{o.order_id}</td>
                      <td className="py-2.5 text-slate-200">{o.store}</td>
                      <td className="py-2.5">
                        <span
                          className={`inline-flex px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                            o.status === "delayed"
                              ? "bg-rose-500/20 text-rose-300 border border-rose-400/30"
                              : "bg-amber-500/20 text-amber-300 border border-amber-400/30"
                          }`}
                        >
                          {o.status}
                        </span>
                      </td>
                      <td className="py-2.5 text-right font-mono text-white tabular-nums">{currency.format(o.amount)}</td>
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
