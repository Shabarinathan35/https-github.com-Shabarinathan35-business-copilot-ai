"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Building2,
  Database,
  Download,
  Layers,
  Plus,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";
import { api, type AdminOverview, type MasterItem } from "@/lib/api";
import { Tilt3DCard } from "@/components/Scene3D";

interface AdminPanelProps {
  token: string;
}

const MASTER_TEMPLATE_CSV = `business_category,master_code,name,category,unit,description
Grocery,GRC-101,Tata Salt Iodized 1kg,Staples,pack,tata salt iodized 1kg packet
Grocery,GRC-102,Fortune Sunflower Oil 1L,Oils,pouch,fortune refined sunflower oil 1 litre
Pharmacy,PHM-S101,Dolo 650mg Tablet,Analgesic,tablet,dolo paracetamol 650mg tablet
Electronics,ELC-101,Logitech Wireless Mouse,Peripherals,pcs,wireless optical mouse usb
Hardware,HRD-101,Bosch Impact Drill 13mm,Power Tools,set,bosch 13mm electric impact drill
`;

function downloadMasterTemplate() {
  const blob = new Blob([MASTER_TEMPLATE_CSV], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "master_catalog_template.csv";
  a.click();
  URL.revokeObjectURL(url);
}

export function AdminPanel({ token }: AdminPanelProps) {
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<string>("");
  const [uploadCategory, setUploadCategory] = useState<string>("Pharmacy");
  const [masters, setMasters] = useState<MasterItem[]>([]);
  const [masterTotal, setMasterTotal] = useState(0);
  const [search, setSearch] = useState("");
  const [busy, setBusy] = useState(false);
  const [banner, setBanner] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [newItem, setNewItem] = useState({
    business_category: "Pharmacy",
    master_code: "",
    name: "",
    category: "General",
    unit: "pcs",
    description: "",
  });

  const loadOverview = useCallback(async () => {
    try {
      const ov = await api.adminOverview(token);
      setOverview(ov);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load admin overview");
    }
  }, [token]);

  const loadMasters = useCallback(async () => {
    try {
      const res = await api.masterItems(token, search, 60, selectedCategory);
      setMasters(res.items);
      setMasterTotal(res.total);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load master items");
    }
  }, [token, search, selectedCategory]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  useEffect(() => {
    loadMasters();
  }, [loadMasters]);

  async function handleSeedMulti() {
    setBusy(true);
    setError(null);
    setBanner(null);
    try {
      const res = await api.adminSeedMultiBusiness(token);
      setBanner(
        `Seeded multi-business master catalog: ${res.added} new items added (${res.skipped} already existed).`
      );
      await Promise.all([loadOverview(), loadMasters()]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to seed catalog");
    } finally {
      setBusy(false);
    }
  }

  async function handleUploadMaster(file: File | null) {
    if (!file) return;
    setBusy(true);
    setError(null);
    setBanner(null);
    try {
      const cat = uploadCategory.trim() || "General";
      const res = await api.adminUploadMasterItems(token, file, cat);
      setBanner(
        `Uploaded master data: ${res.added} added, ${res.updated} updated (default business category: ${res.business_category}).`
      );
      await Promise.all([loadOverview(), loadMasters()]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Master upload failed");
    } finally {
      setBusy(false);
    }
  }

  async function handleAddSingle(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBanner(null);
    try {
      await api.createMasterItem(token, {
        ...newItem,
        description: newItem.description || newItem.name,
      });
      setBanner(`Added Master Item ${newItem.master_code} under ${newItem.business_category}.`);
      setNewItem({ ...newItem, master_code: "", name: "", description: "" });
      await Promise.all([loadOverview(), loadMasters()]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add master item");
    }
  }

  async function handleDeleteCategory(bcat: string) {
    setError(null);
    setBanner(null);
    try {
      const res = await api.adminDeleteCategory(token, bcat);
      setBanner(`Removed category "${res.business_category}" (${res.deleted_count} master items deleted).`);
      if (selectedCategory === bcat) setSelectedCategory("");
      await Promise.all([loadOverview(), loadMasters()]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Delete failed");
    }
  }

  return (
    <div className="space-y-6">
      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Tilt3DCard>
          <div className="rounded-2xl bg-gradient-to-br from-[#19112B] to-[#130D21] p-5 border border-purple-400/35 shadow-lg">
            <p className="text-[11px] uppercase tracking-wider text-purple-300 flex items-center gap-1.5">
              <Database className="h-3.5 w-3.5" /> Master Items
            </p>
            <p className="text-3xl font-bold tabular-nums text-white mt-1">
              {(overview?.total_masters ?? 0).toLocaleString()}
            </p>
            <p className="text-xs text-slate-400 mt-1">
              {overview?.categories.length ?? 0} business categories
            </p>
          </div>
        </Tilt3DCard>

        <Tilt3DCard>
          <div className="rounded-2xl bg-[#130D21]/90 p-5 border border-amber-400/25 shadow-xl">
            <p className="text-[11px] uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
              <Building2 className="h-3.5 w-3.5" /> Organizations
            </p>
            <p className="text-3xl font-bold tabular-nums text-amber-300 mt-1">
              {overview?.total_orgs ?? 0}
            </p>
            <p className="text-xs text-slate-400 mt-1">{overview?.total_users ?? 0} registered users</p>
          </div>
        </Tilt3DCard>

        <Tilt3DCard>
          <div className="rounded-2xl bg-[#130D21]/90 p-5 border border-emerald-400/25 shadow-xl">
            <p className="text-[11px] uppercase tracking-wider text-emerald-300 flex items-center gap-1.5">
              <ShieldCheck className="h-3.5 w-3.5" /> Total Mappings
            </p>
            <p className="text-3xl font-bold tabular-nums text-emerald-300 mt-1">
              {(overview?.total_mappings ?? 0).toLocaleString()}
            </p>
            <p className="text-xs text-slate-400 mt-1">Across all organizations</p>
          </div>
        </Tilt3DCard>

        <Tilt3DCard>
          <div className="rounded-2xl bg-[#130D21]/90 p-5 border border-purple-400/25 shadow-xl">
            <p className="text-[11px] uppercase tracking-wider text-purple-300 flex items-center gap-1.5">
              <Sparkles className="h-3.5 w-3.5" /> Auto-Mapped
            </p>
            <p className="text-3xl font-bold tabular-nums text-purple-200 mt-1">
              {(overview?.auto_mapped_total ?? 0).toLocaleString()}
            </p>
            <p className="text-xs text-slate-400 mt-1">AI matched &amp; approved</p>
          </div>
        </Tilt3DCard>
      </div>

      {/* Bulk Master Data Upload */}
      <div className="rounded-2xl bg-[#130D21]/90 border border-white/15 p-6 shadow-xl space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <Layers className="h-4 w-4 text-amber-300" /> Admin Master Data Upload
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Upload master catalogs for any business vertical (Pharmacy, Grocery, Electronics, Hardware, Apparel, or custom).
              Users automatically see these categories and map items within their chosen vertical.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={downloadMasterTemplate}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-white/15 bg-white/5 hover:bg-white/10 text-xs font-semibold text-amber-300 cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" /> Template CSV
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={handleSeedMulti}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-purple-600 via-fuchsia-600 to-amber-500 hover:brightness-110 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
            >
              <Sparkles className="h-3.5 w-3.5" /> Seed 5 Business Categories
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
          <div className="md:col-span-4">
            <label className="block text-[11px] font-semibold text-slate-400 mb-1">
              Default Business Category (if CSV has no business_category column)
            </label>
            <input
              type="text"
              value={uploadCategory}
              onChange={(e) => setUploadCategory(e.target.value)}
              placeholder="e.g. Pharmacy, Grocery, AutoParts"
              className="w-full px-3 py-2 rounded-xl bg-[#1B132D] border border-white/15 text-xs text-white focus:border-purple-400 focus:outline-none"
            />
          </div>

          <div className="md:col-span-8 pt-4">
            <label className="flex items-center justify-center gap-2.5 rounded-xl border-2 border-dashed border-purple-400/40 hover:border-purple-400 bg-white/5 px-4 py-3 cursor-pointer transition text-xs font-semibold text-white">
              <Upload className="h-4 w-4 text-amber-300" />
              {busy ? "Uploading Master Data..." : "Upload Master CSV / Excel (up to 15 MB)"}
              <input
                type="file"
                accept=".csv,.xlsx,.xls"
                disabled={busy}
                className="hidden"
                onChange={(e) => {
                  handleUploadMaster(e.target.files?.[0] ?? null);
                  e.target.value = "";
                }}
              />
            </label>
          </div>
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

      {/* Category Cards */}
      <div className="rounded-2xl bg-[#130D21]/90 border border-white/15 p-5 shadow-xl space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-white">Active Business Categories</h3>
          {selectedCategory && (
            <button
              type="button"
              onClick={() => setSelectedCategory("")}
              className="text-xs text-amber-300 hover:underline cursor-pointer"
            >
              Show All Categories
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {(overview?.categories ?? []).map((cat) => {
            const active = selectedCategory === cat.business_category;
            return (
              <div
                key={cat.business_category}
                className={`rounded-xl p-4 border transition flex items-center justify-between gap-2 ${
                  active
                    ? "bg-purple-500/25 border-amber-300/50"
                    : "bg-white/5 border-white/10 hover:border-purple-400/40"
                }`}
              >
                <button
                  type="button"
                  onClick={() => setSelectedCategory(cat.business_category)}
                  className="text-left flex-1 cursor-pointer"
                >
                  <p className="text-sm font-bold text-white">{cat.business_category}</p>
                  <p className="text-xs text-slate-400 tabular-nums mt-0.5">
                    {cat.count.toLocaleString()} master items
                  </p>
                </button>
                <button
                  type="button"
                  title={`Delete ${cat.business_category}`}
                  onClick={() => handleDeleteCategory(cat.business_category)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/15 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Add Single Master Item + Browse Table */}
      <div className="rounded-2xl bg-[#130D21]/90 border border-white/15 p-5 shadow-xl space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-sm font-bold text-white">
            Browse Master Items ({masterTotal.toLocaleString()}
            {selectedCategory ? ` in ${selectedCategory}` : ""})
          </h3>
          <div className="relative">
            <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search code, name, category..."
              className="pl-8 pr-3 py-1.5 rounded-xl bg-white/5 border border-white/15 text-xs text-white w-64"
            />
          </div>
        </div>

        <form onSubmit={handleAddSingle} className="grid grid-cols-1 sm:grid-cols-6 gap-2">
          <input
            required
            placeholder="Business Category"
            value={newItem.business_category}
            onChange={(e) => setNewItem({ ...newItem, business_category: e.target.value })}
            className="px-3 py-1.5 rounded-lg bg-white/5 border border-white/15 text-xs text-white"
          />
          <input
            required
            placeholder="Code (e.g. GRC-201)"
            value={newItem.master_code}
            onChange={(e) => setNewItem({ ...newItem, master_code: e.target.value })}
            className="px-3 py-1.5 rounded-lg bg-white/5 border border-white/15 text-xs text-white"
          />
          <input
            required
            placeholder="Master Item Name"
            value={newItem.name}
            onChange={(e) => setNewItem({ ...newItem, name: e.target.value })}
            className="sm:col-span-2 px-3 py-1.5 rounded-lg bg-white/5 border border-white/15 text-xs text-white"
          />
          <input
            placeholder="Sub-category"
            value={newItem.category}
            onChange={(e) => setNewItem({ ...newItem, category: e.target.value })}
            className="px-3 py-1.5 rounded-lg bg-white/5 border border-white/15 text-xs text-white"
          />
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-lg bg-amber-400 text-slate-950 text-xs font-semibold cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" /> Add Item
          </button>
        </form>

        <div className="overflow-x-auto max-h-80 overflow-y-auto">
          <table className="w-full text-xs text-left">
            <thead>
              <tr className="border-b border-white/10 text-slate-400">
                <th className="pb-2">Business Category</th>
                <th className="pb-2">Code</th>
                <th className="pb-2">Name</th>
                <th className="pb-2">Sub-Category</th>
                <th className="pb-2">Unit</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {masters.map((m) => (
                <tr key={m.id} className="hover:bg-white/5">
                  <td className="py-2">
                    <span className="px-2 py-0.5 rounded-full bg-purple-500/20 border border-purple-400/30 text-purple-200 text-[10px] font-semibold">
                      {m.business_category}
                    </span>
                  </td>
                  <td className="py-2 font-mono text-amber-300">{m.master_code}</td>
                  <td className="py-2 font-medium text-white">{m.name}</td>
                  <td className="py-2 text-slate-300">{m.category}</td>
                  <td className="py-2 text-slate-400">{m.unit}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
