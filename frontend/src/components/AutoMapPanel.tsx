"use client";

import { useCallback, useEffect, useState } from "react";
import {
  ArrowRight,
  Check,
  Database,
  Layers,
  Plus,
  Sparkles,
  Upload,
  Wand2,
} from "lucide-react";
import {
  api,
  type AutoMapSummary,
  type MasterItem,
  type OrgItemInput,
  type OrgItemMapping,
} from "@/lib/api";
import { Tilt3DCard } from "@/components/Scene3D";

interface AutoMapPanelProps {
  token: string;
}

const SAMPLE_ITEMS_BY_TYPE: Record<string, OrgItemInput[]> = {
  b2b: [
    {
      source_sku: "SUP-WL-MS-10",
      source_name: "WL Optical Mouse Bulk",
      source_category: "Peripherals",
      source_unit: "box",
      source_description: "2.4ghz wireless optical mouse",
    },
    {
      source_sku: "SUP-KBD-MEC",
      source_name: "Mechanical KBD Tactile",
      source_category: "Peripherals",
      source_unit: "pcs",
      source_description: "backlit usb mechanical keyboard",
    },
    {
      source_sku: "SUP-ERGO-CHR",
      source_name: "Ergo Mesh Office Chair",
      source_category: "Furniture",
      source_unit: "unit",
      source_description: "lumbar support mesh chair",
    },
    {
      source_sku: "SUP-USBC-DNG",
      source_name: "USB-C Multiport Dongle",
      source_category: "Accessories",
      source_unit: "pcs",
      source_description: "hdmi ethernet pd hub adapter",
    },
    {
      source_sku: "SUP-CUST-X9",
      source_name: "Industrial Barcode Scanner Pro",
      source_category: "Warehouse",
      source_unit: "unit",
      source_description: "2d rugged warehouse scanner",
    },
  ],
  b2c: [
    {
      source_sku: "RET-ANC-HP",
      source_name: "ANC Wireless Headphones",
      source_category: "Audio",
      source_unit: "pcs",
      source_description: "over ear bluetooth noise cancelling",
    },
    {
      source_sku: "RET-SSD-1TB",
      source_name: "Portable NVMe SSD 1TB",
      source_category: "Storage",
      source_unit: "pcs",
      source_description: "external usb-c 1tb drive",
    },
    {
      source_sku: "RET-MON-27",
      source_name: "27in UHD 4K IPS Monitor",
      source_category: "Displays",
      source_unit: "unit",
      source_description: "4k ips display screen",
    },
    {
      source_sku: "RET-LAMP-01",
      source_name: "Smart LED Desk Lamp",
      source_category: "Lighting",
      source_unit: "pcs",
      source_description: "dimmable usb eye care lamp",
    },
    {
      source_sku: "RET-GIFT-99",
      source_name: "Artisan Ceramic Mug Set",
      source_category: "Lifestyle",
      source_unit: "box",
      source_description: "handmade ceramic coffee mugs",
    },
  ],
};

export function AutoMapPanel({ token }: AutoMapPanelProps) {
  const [masters, setMasters] = useState<MasterItem[]>([]);
  const [mappings, setMappings] = useState<OrgItemMapping[]>([]);
  const [summary, setSummary] = useState<AutoMapSummary>({
    total: 0,
    auto_mapped: 0,
    needs_review: 0,
    approved: 0,
    unmapped: 0,
    avg_confidence: 0,
  });
  const [businessType, setBusinessType] = useState<"b2b" | "b2c" | "wholesale" | "retail">("b2b");
  const [filter, setFilter] = useState<string>("all");
  const [busy, setBusy] = useState(false);
  const [banner, setBanner] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showMasters, setShowMasters] = useState(false);
  const [newMaster, setNewMaster] = useState({ master_code: "", name: "", category: "General", unit: "pcs" });

  const loadAll = useCallback(async () => {
    try {
      const [mRes, mapRes] = await Promise.all([api.masterItems(token), api.mappings(token)]);
      setMasters(mRes.items);
      setMappings(mapRes.mappings);
      setSummary(mapRes.summary);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load automapping data");
    }
  }, [token]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  async function handleLoadSample() {
    setBusy(true);
    setError(null);
    setBanner(null);
    try {
      const sampleKey = businessType === "b2c" || businessType === "retail" ? "b2c" : "b2b";
      const res = await api.loadOrgItems(token, {
        business_type: businessType,
        auto_run: true,
        items: SAMPLE_ITEMS_BY_TYPE[sampleKey],
      });
      setBanner(
        `Loaded ${res.added} new & ${res.updated} updated ${businessType.toUpperCase()} items • Auto-mapped: ${res.mapping_summary.auto_mapped}, Needs review: ${res.mapping_summary.needs_review}`
      );
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load sample items");
    } finally {
      setBusy(false);
    }
  }

  async function handleFileUpload(file: File | null) {
    if (!file) return;
    setBusy(true);
    setError(null);
    setBanner(null);
    try {
      const res = await api.uploadOrgItems(token, file, businessType, true);
      setBanner(
        `Uploaded ${res.added} new & ${res.updated} updated items • Auto-mapped: ${res.mapping_summary.auto_mapped}`
      );
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setBusy(false);
    }
  }

  async function handleRunAutoMap() {
    setBusy(true);
    setError(null);
    try {
      const res = await api.runAutoMap(token, true);
      setBanner(
        `AI Automapper processed ${res.processed} items: ${res.auto_mapped} auto-mapped, ${res.needs_review} needs review, ${res.unmapped} unmapped.`
      );
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Automap run failed");
    } finally {
      setBusy(false);
    }
  }

  async function handlePatch(
    itemId: number,
    payload: { master_item_id?: number; mapping_status?: string; promote_to_master?: boolean }
  ) {
    setError(null);
    try {
      await api.updateMapping(token, itemId, payload);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update mapping");
    }
  }

  async function handleAddMaster(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await api.createMasterItem(token, { ...newMaster, description: newMaster.name });
      setNewMaster({ master_code: "", name: "", category: "General", unit: "pcs" });
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add master item");
    }
  }

  const visible = mappings.filter((m) => (filter === "all" ? true : m.mapping_status === filter));

  return (
    <div className="space-y-6">
      {/* 3D KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Tilt3DCard>
          <div className="rounded-2xl bg-gradient-to-br from-[#19112B] to-[#130D21] text-white p-5 border border-purple-400/35 shadow-lg">
            <p className="text-[11px] uppercase tracking-wider text-purple-300">Org Items Loaded</p>
            <p className="text-3xl font-bold tabular-nums mt-1">{summary.total}</p>
            <p className="text-xs text-slate-400 mt-1">{masters.length} Master Items available</p>
          </div>
        </Tilt3DCard>

        <Tilt3DCard>
          <div className="rounded-2xl bg-[#130D21]/90 p-5 border border-emerald-400/25 shadow-xl">
            <p className="text-[11px] uppercase tracking-wider text-emerald-300">Auto-Mapped / Approved</p>
            <p className="text-3xl font-bold tabular-nums text-emerald-300 mt-1">
              {summary.auto_mapped + summary.approved}
            </p>
            <p className="text-xs text-slate-400 mt-1">High-confidence master links</p>
          </div>
        </Tilt3DCard>

        <Tilt3DCard>
          <div className="rounded-2xl bg-[#130D21]/90 p-5 border border-amber-400/25 shadow-xl">
            <p className="text-[11px] uppercase tracking-wider text-amber-300">Needs Review / Unmapped</p>
            <p className="text-3xl font-bold tabular-nums text-amber-300 mt-1">
              {summary.needs_review + summary.unmapped}
            </p>
            <p className="text-xs text-slate-400 mt-1">Ready for approve or promote</p>
          </div>
        </Tilt3DCard>

        <Tilt3DCard>
          <div className="rounded-2xl bg-[#130D21]/90 p-5 border border-purple-400/25 shadow-xl">
            <p className="text-[11px] uppercase tracking-wider text-purple-300">Avg AI Confidence</p>
            <p className="text-3xl font-bold tabular-nums text-purple-200 mt-1">
              {Math.round(summary.avg_confidence * 100)}%
            </p>
            <p className="text-xs text-slate-400 mt-1">Hybrid token + AI scorer</p>
          </div>
        </Tilt3DCard>
      </div>

      {/* Action Control Bar */}
      <div className="rounded-2xl bg-[#130D21]/90 border border-white/15 p-5 shadow-xl space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-amber-300" /> AI Organization-to-Master Automapper
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Load B2B, B2C, wholesale, or retail items — new organizations automatically map against existing Master Items.
            </p>
          </div>

          <button
            type="button"
            onClick={() => setShowMasters((s) => !s)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-white/15 bg-white/5 hover:bg-white/10 text-xs font-semibold text-slate-200 cursor-pointer"
          >
            <Database className="h-3.5 w-3.5 text-purple-300" />
            {showMasters ? "Hide" : "View"} Master Catalog ({masters.length})
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            value={businessType}
            onChange={(e) => setBusinessType(e.target.value as typeof businessType)}
            className="px-3 py-2 rounded-xl border border-white/15 bg-[#1B132D] text-xs font-semibold text-white"
          >
            <option value="b2b">B2B Supplier</option>
            <option value="b2c">B2C Retail</option>
            <option value="wholesale">Wholesale</option>
            <option value="retail">Marketplace / Retail</option>
          </select>

          <button
            type="button"
            disabled={busy}
            onClick={handleLoadSample}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-purple-500/20 hover:bg-purple-500/30 border border-purple-400/30 text-xs font-semibold text-purple-200 cursor-pointer disabled:opacity-50"
          >
            <Layers className="h-3.5 w-3.5" /> Load Sample {businessType.toUpperCase()} Items
          </button>

          <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-semibold text-slate-200 cursor-pointer">
            <Upload className="h-3.5 w-3.5" /> Upload CSV / Excel
            <input
              type="file"
              accept=".csv,.xlsx,.xls"
              className="hidden"
              onChange={(e) => handleFileUpload(e.target.files?.[0] ?? null)}
            />
          </label>

          <button
            type="button"
            disabled={busy || mappings.length === 0}
            onClick={handleRunAutoMap}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-purple-600 via-fuchsia-600 to-amber-500 hover:brightness-110 text-white text-xs font-semibold shadow-md cursor-pointer disabled:opacity-50"
          >
            <Wand2 className={`h-3.5 w-3.5 ${busy ? "animate-spin" : ""}`} />
            {busy ? "Mapping..." : "Re-run AI Automap"}
          </button>
        </div>

        {banner && (
          <div className="rounded-xl bg-emerald-500/15 border border-emerald-400/30 px-3.5 py-2.5 text-xs text-emerald-200">
            {banner}
          </div>
        )}
        {error && (
          <div className="rounded-xl bg-rose-500/15 border border-rose-400/30 px-3.5 py-2.5 text-xs text-rose-200">
            {error}
          </div>
        )}
      </div>

      {/* Master Catalog Drawer */}
      {showMasters && (
        <div className="rounded-2xl bg-[#100A1C] text-white p-5 border border-purple-400/25 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold">Canonical Master Catalog</h3>
            <span className="text-xs text-slate-400">Shared target items for all organizations</span>
          </div>

          <form onSubmit={handleAddMaster} className="grid grid-cols-1 sm:grid-cols-5 gap-2">
            <input
              required
              placeholder="MST-013"
              value={newMaster.master_code}
              onChange={(e) => setNewMaster({ ...newMaster, master_code: e.target.value })}
              className="px-3 py-1.5 rounded-lg bg-white/5 border border-white/15 text-xs text-white"
            />
            <input
              required
              placeholder="Master Item Name"
              value={newMaster.name}
              onChange={(e) => setNewMaster({ ...newMaster, name: e.target.value })}
              className="sm:col-span-2 px-3 py-1.5 rounded-lg bg-white/5 border border-white/15 text-xs text-white"
            />
            <input
              placeholder="Category"
              value={newMaster.category}
              onChange={(e) => setNewMaster({ ...newMaster, category: e.target.value })}
              className="px-3 py-1.5 rounded-lg bg-white/5 border border-white/15 text-xs text-white"
            />
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-lg bg-amber-400 text-slate-950 text-xs font-semibold cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" /> Add Master
            </button>
          </form>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-60 overflow-y-auto">
            {masters.map((m) => (
              <div key={m.id} className="rounded-xl bg-white/5 border border-white/10 p-3 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-amber-300">{m.master_code}</span>
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-white/10 text-slate-300">{m.category}</span>
                </div>
                <p className="font-semibold text-white mt-1">{m.name}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Filter Pills */}
      <div className="flex flex-wrap gap-2">
        {[
          { key: "all", label: `All (${summary.total})` },
          { key: "auto_mapped", label: `Auto-Mapped (${summary.auto_mapped})` },
          { key: "needs_review", label: `Needs Review (${summary.needs_review})` },
          { key: "approved", label: `Approved (${summary.approved})` },
          { key: "unmapped", label: `Unmapped (${summary.unmapped})` },
        ].map((f) => (
          <button
            key={f.key}
            type="button"
            onClick={() => setFilter(f.key)}
            className={`px-3 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer ${
              filter === f.key
                ? "bg-gradient-to-r from-purple-600 to-amber-500 text-white shadow-sm"
                : "bg-white/5 border border-white/15 text-slate-300 hover:bg-white/10"
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {/* Mapping Cards */}
      {visible.length === 0 ? (
        <div className="rounded-2xl bg-[#130D21]/80 border border-dashed border-white/20 p-10 text-center text-sm text-slate-400">
          No organization items yet. Click <strong className="text-white">Load Sample B2B/B2C Items</strong> or upload a CSV/Excel file above.
        </div>
      ) : (
        <div className="space-y-3">
          {visible.map((row) => {
            const pct = Math.round(row.confidence * 100);
            return (
              <Tilt3DCard key={row.id} intensity={4}>
                <div className="rounded-2xl bg-[#130D21]/90 border border-white/15 p-4 shadow-lg grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
                  {/* Source Org Item */}
                  <div className="lg:col-span-4 space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 rounded-md bg-purple-500/20 border border-purple-400/30 text-[10px] font-bold uppercase text-purple-200">
                        {row.business_type}
                      </span>
                      <span className="font-mono text-xs text-slate-400">{row.source_sku}</span>
                    </div>
                    <p className="text-sm font-semibold text-white">{row.source_name}</p>
                    <p className="text-xs text-slate-400">
                      {row.source_category || "Uncategorized"} • {row.source_unit}
                    </p>
                  </div>

                  {/* Confidence Beam */}
                  <div className="lg:col-span-3 space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-300 flex items-center gap-1">
                        <ArrowRight className="h-3.5 w-3.5 text-amber-300" /> AI Confidence
                      </span>
                      <span className="font-mono font-semibold text-white">{pct}%</span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-white/10 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${
                          pct >= 72
                            ? "bg-gradient-to-r from-emerald-400 to-cyan-400"
                            : pct >= 38
                            ? "bg-gradient-to-r from-amber-400 to-orange-400"
                            : "bg-rose-500"
                        }`}
                        style={{ width: `${Math.max(6, pct)}%` }}
                      />
                    </div>
                    <p className="text-[11px] text-slate-400 truncate" title={row.match_reason}>
                      {row.match_reason}
                    </p>
                  </div>

                  {/* Mapped Master Item + Controls */}
                  <div className="lg:col-span-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex-1 min-w-0">
                      <select
                        value={row.master_item?.id ?? ""}
                        onChange={(e) => {
                          const val = Number(e.target.value);
                          if (val) handlePatch(row.id, { master_item_id: val, mapping_status: "approved" });
                        }}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-white/15 bg-[#1B132D] text-xs font-medium text-white"
                      >
                        <option value="">-- Unmapped (Select Master Item) --</option>
                        {masters.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.master_code} • {m.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {row.master_item && row.mapping_status !== "approved" && (
                        <button
                          type="button"
                          onClick={() => handlePatch(row.id, { mapping_status: "approved" })}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer"
                        >
                          <Check className="h-3.5 w-3.5" /> Approve
                        </button>
                      )}
                      {!row.master_item && (
                        <button
                          type="button"
                          onClick={() => handlePatch(row.id, { promote_to_master: true })}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-purple-600 hover:bg-purple-500 text-white text-xs font-semibold cursor-pointer"
                        >
                          <Plus className="h-3.5 w-3.5" /> Promote to Master
                        </button>
                      )}
                      {row.mapping_status === "approved" && (
                        <span className="px-2.5 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/30 text-emerald-300 text-xs font-semibold">
                          Approved
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </Tilt3DCard>
            );
          })}
        </div>
      )}
    </div>
  );
}
