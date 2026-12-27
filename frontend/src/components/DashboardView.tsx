"use client";

import { useState } from "react";
import { ArrowRight } from "lucide-react";
import type { InventoryItem, PendingOrder, SalesDashboard } from "@/lib/api";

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
  maximumFractionDigits: 0,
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

  if (loading && !sales) {
    return (
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="h-28 rounded-xl bg-[#19191b] border border-white/[0.08] p-5" />
        ))}
      </div>
    );
  }

  const totalRevenue = sales?.total_revenue ?? 0;
  const orderCount = sales?.orders ?? 0;
  const reorderCount = inventory.length;
  const pendingCount = pending.length;
  const stores = [...(sales?.by_store ?? [])].sort((a, b) => b.revenue - a.revenue);
  const maxStoreRevenue = Math.max(...stores.map((s) => s.revenue), 1);
  const days = sales?.by_day ?? [];
  const maxDayRevenue = Math.max(...days.map((d) => d.revenue), 1);

  const chartPoints = days
    .map((d, idx) => {
      const x = days.length === 1 ? 300 : (idx / (days.length - 1)) * 600;
      const y = 210 - (d.revenue / maxDayRevenue) * 180;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-medium tracking-[-0.02em] text-[#ededed]">Overview</h1>
          <p className="text-[13px] text-[#85858b] mt-1">
            Sales revenue, store performance, reorder alerts, and pending orders
          </p>
        </div>

        <div className="flex items-center gap-2">
          {onGoToAutomap && (
            <button
              type="button"
              onClick={onGoToAutomap}
              className="h-9 px-3.5 rounded-lg border border-white/[0.08] bg-[#19191b] hover:bg-[#232325] text-[13px] font-medium text-[#ededed] transition-colors cursor-pointer inline-flex items-center gap-1.5"
            >
              Item mapping
              <ArrowRight className="h-3.5 w-3.5 text-[#85858b]" strokeWidth={1.5} />
            </button>
          )}
          <button
            type="button"
            onClick={onGoToUpload}
            className="h-9 px-3.5 rounded-lg bg-[#ededed] text-[#141415] hover:bg-white text-[13px] font-medium transition-colors cursor-pointer"
          >
            Upload data
          </button>
        </div>
      </div>

      {/* Stat Cards: Numbers Only */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Total revenue" value={currency.format(totalRevenue)} note="Excludes cancelled orders" />
        <StatCard label="Active orders" value={String(orderCount)} note={`Across ${stores.length} stores`} />
        <StatCard
          label="Reorder alerts"
          value={String(reorderCount)}
          note={reorderCount > 0 ? "At or below threshold" : "Stock healthy"}
          tone={reorderCount > 0 ? "amber" : "default"}
        />
        <StatCard
          label="Pending or delayed"
          value={String(pendingCount)}
          note={pendingCount > 0 ? "In fulfillment queue" : "All clear"}
          tone={pendingCount > 0 ? "red" : "default"}
        />
      </div>

      {/* Asymmetric Data Row: One Dominant Trend Chart + Narrow Ranked Store List */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-8 rounded-2xl bg-[#19191b] border border-white/[0.08] p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-[14px] font-medium text-[#ededed]">Daily revenue</h2>
              <p className="text-[12px] text-[#85858b] mt-0.5">
                {hoveredDay
                  ? `${hoveredDay.date} · ${currency.format(hoveredDay.revenue)}`
                  : `${days.length} reporting days`}
              </p>
            </div>
            <span className="font-mono text-[12px] text-[#e5a93c] tabular-nums">
              {currency.format(totalRevenue)}
            </span>
          </div>

          {days.length > 0 ? (
            <div className="space-y-2 pt-2">
              <svg viewBox="0 0 600 220" className="w-full h-64 overflow-visible" role="img" aria-label="Daily revenue trend">
                {[30, 90, 150, 210].map((y) => (
                  <line
                    key={y}
                    x1="0"
                    x2="600"
                    y1={y}
                    y2={y}
                    stroke="rgba(237,237,237,0.06)"
                    strokeWidth="1"
                  />
                ))}
                {days.length > 1 && (
                  <>
                    <defs>
                      <linearGradient id="revArea" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#e5a93c" stopOpacity="0.16" />
                        <stop offset="100%" stopColor="#e5a93c" stopOpacity="0" />
                      </linearGradient>
                    </defs>
                    <polygon points={`0,210 ${chartPoints} 600,210`} fill="url(#revArea)" />
                    <polyline
                      fill="none"
                      stroke="#e5a93c"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      points={chartPoints}
                    />
                  </>
                )}
                {days.map((d, idx) => {
                  const cx = days.length === 1 ? 300 : (idx / (days.length - 1)) * 600;
                  const cy = 210 - (d.revenue / maxDayRevenue) * 180;
                  const isHover = hoveredDay?.date === d.date;
                  return (
                    <circle
                      key={d.date}
                      cx={cx}
                      cy={cy}
                      r={isHover ? 5 : 3}
                      fill={isHover ? "#e5a93c" : "#19191b"}
                      stroke="#e5a93c"
                      strokeWidth="2"
                      className="cursor-pointer transition-colors"
                      onMouseEnter={() => setHoveredDay(d)}
                      onMouseLeave={() => setHoveredDay(null)}
                    />
                  );
                })}
              </svg>
              <div className="flex justify-between font-mono text-[11px] text-[#85858b] tabular-nums">
                <span>{days[0]?.date}</span>
                <span>{days[days.length - 1]?.date}</span>
              </div>
            </div>
          ) : (
            <p className="text-[13px] text-[#85858b] py-20 text-center">No daily revenue data yet</p>
          )}
        </div>

        {/* Ranked Store Breakdown */}
        <div className="lg:col-span-4 rounded-2xl bg-[#19191b] border border-white/[0.08] p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-[14px] font-medium text-[#ededed]">Revenue by store</h2>
            <span className="font-mono text-[12px] text-[#85858b] tabular-nums">{stores.length}</span>
          </div>

          {stores.length > 0 ? (
            <div className="space-y-4 pt-1">
              {stores.map((s, idx) => {
                const pct = Math.max(6, Math.round((s.revenue / maxStoreRevenue) * 100));
                return (
                  <div key={s.store} className="space-y-1.5">
                    <div className="flex items-center justify-between text-[13px]">
                      <span className="text-[#ededed] truncate pr-2">{s.store}</span>
                      <span className="font-mono text-[12px] text-[#a1a1a6] tabular-nums shrink-0">
                        {currency.format(s.revenue)}
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-[#232325] overflow-hidden">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${pct}%`,
                          backgroundColor: idx === 0 ? "#e5a93c" : "#52525b",
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="text-[13px] text-[#85858b] py-16 text-center">No store data yet</p>
          )}
        </div>
      </div>

      {/* Tables Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-2xl bg-[#19191b] border border-white/[0.08] p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-[14px] font-medium text-[#ededed]">Reorder alerts</h2>
            <span className="font-mono text-[12px] text-[#85858b] tabular-nums">{reorderCount}</span>
          </div>
          {inventory.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-[13px] text-left">
                <thead>
                  <tr className="border-b border-white/[0.08] text-[12px] text-[#85858b]">
                    <th className="pb-2.5 font-normal">SKU</th>
                    <th className="pb-2.5 font-normal">Product</th>
                    <th className="pb-2.5 font-normal text-right">Stock</th>
                    <th className="pb-2.5 font-normal text-right">Reorder at</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {inventory.map((item) => (
                    <tr key={item.sku} className="hover:bg-[#232325]/60 transition-colors">
                      <td className="py-2.5 font-mono text-[12px] text-[#a1a1a6]">{item.sku}</td>
                      <td className="py-2.5 text-[#ededed]">{item.name}</td>
                      <td className="py-2.5 font-mono text-[12px] text-right text-[#e5a93c] tabular-nums">{item.stock}</td>
                      <td className="py-2.5 font-mono text-[12px] text-right text-[#85858b] tabular-nums">{item.reorder_level}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="text-[13px] text-[#85858b] py-6 text-center">All products are above reorder thresholds</p>
          )}
        </div>

        <div className="rounded-2xl bg-[#19191b] border border-white/[0.08] p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-[14px] font-medium text-[#ededed]">Pending and delayed orders</h2>
            <span className="font-mono text-[12px] text-[#85858b] tabular-nums">{pendingCount}</span>
          </div>
          {pending.length > 0 ? (
            <div className="overflow-x-auto max-h-64 overflow-y-auto">
              <table className="w-full text-[13px] text-left">
                <thead>
                  <tr className="border-b border-white/[0.08] text-[12px] text-[#85858b]">
                    <th className="pb-2.5 font-normal">Order</th>
                    <th className="pb-2.5 font-normal">Store</th>
                    <th className="pb-2.5 font-normal">Status</th>
                    <th className="pb-2.5 font-normal text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {pending.map((o) => (
                    <tr key={o.order_id} className="hover:bg-[#232325]/60 transition-colors">
                      <td className="py-2.5 font-mono text-[12px] text-[#a1a1a6]">{o.order_id}</td>
                      <td className="py-2.5 text-[#ededed]">{o.store}</td>
                      <td className="py-2.5 text-[12px] text-[#a1a1a6]">
                        <span className="inline-flex items-center gap-1.5 capitalize">
                          <span
                            className="h-1.5 w-1.5 rounded-full"
                            style={{ backgroundColor: o.status === "delayed" ? "#e5484d" : "#e5a93c" }}
                          />
                          {o.status}
                        </span>
                      </td>
                      <td className="py-2.5 font-mono text-[12px] text-right text-[#ededed] tabular-nums">
                        {currency.format(o.amount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="text-[13px] text-[#85858b] py-6 text-center">No pending or delayed orders</p>
          )}
        </div>
      </div>
    </div>
  );
}

function StatCard({
  label,
  value,
  note,
  tone = "default",
}: {
  label: string;
  value: string;
  note: string;
  tone?: "default" | "amber" | "red";
}) {
  const color =
    tone === "amber" ? "text-[#e5a93c]" : tone === "red" ? "text-[#e5484d]" : "text-[#ededed]";
  return (
    <div className="rounded-xl bg-[#19191b] border border-white/[0.08] p-5 space-y-2">
      <p className="text-[12px] text-[#85858b]">{label}</p>
      <p className={`text-[30px] leading-none font-medium tabular-nums tracking-[-0.02em] ${color}`}>
        {value}
      </p>
      <p className="text-[12px] text-[#a1a1a6]">{note}</p>
    </div>
  );
}
