"use client";

import { useCallback, useEffect, useState } from "react";
import { Download, Plus, Search, Trash2, Upload } from "lucide-react";
import { api, type AdminOverview, type MasterItem } from "@/lib/api";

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
      setBanner(`Seeded multi-business catalog — ${res.added} added, ${res.skipped} already existed`);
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
      setBanner(`Uploaded master data — ${res.added} added, ${res.updated} updated`);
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
      setBanner(`Added ${newItem.master_code} under ${newItem.business_category}`);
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
      setBanner(`Removed ${res.business_category} (${res.deleted_count} items)`);
      if (selectedCategory === bcat) setSelectedCategory("");
      await Promise.all([loadOverview(), loadMasters()]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Delete failed");
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-medium tracking-[-0.02em] text-[#ededed]">Admin catalog</h1>
          <p className="text-[13px] text-[#85858b] mt-1">
            Manage canonical master items across business categories
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={downloadMasterTemplate}
            className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-white/[0.08] bg-[#19191b] hover:bg-[#232325] text-[13px] text-[#ededed] cursor-pointer transition-colors"
          >
            <Download className="h-4 w-4 text-[#85858b]" strokeWidth={1.5} />
            Template CSV
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={handleSeedMulti}
            className="h-9 px-3.5 rounded-lg bg-[#ededed] text-[#141415] hover:bg-white text-[13px] font-medium cursor-pointer disabled:opacity-45 transition-colors"
          >
            Seed categories
          </button>
        </div>
      </div>

      {/* Stats Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <AdminStat label="Master items" value={(overview?.total_masters ?? 0).toLocaleString()} note={`${overview?.categories.length ?? 0} categories`} />
        <AdminStat label="Organizations" value={String(overview?.total_orgs ?? 0)} note={`${overview?.total_users ?? 0} users`} />
        <AdminStat label="Total mappings" value={(overview?.total_mappings ?? 0).toLocaleString()} note="Across all orgs" />
        <AdminStat label="Auto-mapped" value={(overview?.auto_mapped_total ?? 0).toLocaleString()} note="Matched or approved" accent />
      </div>

      {/* Upload Section */}
      <div className="rounded-2xl bg-[#19191b] border border-white/[0.08] p-6 space-y-4">
        <h2 className="text-[14px] font-medium text-[#ededed]">Upload master catalog</h2>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
          <div className="md:col-span-4 space-y-1.5">
            <label className="block text-[12px] text-[#85858b]">Default category</label>
            <input
              type="text"
              value={uploadCategory}
              onChange={(e) => setUploadCategory(e.target.value)}
              placeholder="Pharmacy"
              className="w-full h-10 px-3 rounded-lg bg-[#141415] border border-white/[0.08] text-[13px] text-[#ededed] focus:border-[#e5a93c]/60 focus:outline-none"
            />
          </div>

          <div className="md:col-span-8">
            <label className="flex items-center justify-center gap-2 h-10 rounded-lg border border-dashed border-white/[0.14] hover:border-[#e5a93c]/60 bg-[#141415] px-4 cursor-pointer transition-colors text-[13px] text-[#ededed]">
              <Upload className="h-4 w-4 text-[#85858b]" strokeWidth={1.5} />
              {busy ? "Uploading" : "Select master CSV or Excel (max 15 MB)"}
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

      {/* Category Cards */}
      <div className="rounded-2xl bg-[#19191b] border border-white/[0.08] p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-[14px] font-medium text-[#ededed]">Business categories</h2>
          {selectedCategory && (
            <button
              type="button"
              onClick={() => setSelectedCategory("")}
              className="text-[12px] text-[#a1a1a6] hover:text-[#e5a93c] cursor-pointer"
            >
              Show all
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {(overview?.categories ?? []).map((cat) => {
            const active = selectedCategory === cat.business_category;
            return (
              <div
                key={cat.business_category}
                className={`rounded-xl p-4 border transition-colors flex items-center justify-between gap-2 ${
                  active
                    ? "bg-[#232325] border-[#e5a93c]/60"
                    : "bg-[#141415] border-white/[0.08] hover:border-white/[0.16]"
                }`}
              >
                <button
                  type="button"
                  onClick={() => setSelectedCategory(cat.business_category)}
                  className="text-left flex-1 cursor-pointer"
                >
                  <p className="text-[14px] font-medium text-[#ededed]">{cat.business_category}</p>
                  <p className="text-[12px] text-[#85858b] font-mono tabular-nums mt-0.5">
                    {cat.count.toLocaleString()} items
                  </p>
                </button>
                <button
                  type="button"
                  title={`Delete ${cat.business_category}`}
                  onClick={() => handleDeleteCategory(cat.business_category)}
                  className="p-1.5 rounded-md text-[#85858b] hover:text-[#e5484d] hover:bg-[#e5484d]/10 cursor-pointer transition-colors"
                >
                  <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Add Single Master Item & Table */}
      <div className="rounded-2xl bg-[#19191b] border border-white/[0.08] p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-[14px] font-medium text-[#ededed]">
            Master items <span className="font-mono text-[#85858b] ml-1">{masterTotal.toLocaleString()}</span>
          </h2>
          <div className="relative">
            <Search className="h-3.5 w-3.5 text-[#85858b] absolute left-3 top-2.5" strokeWidth={1.5} />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search items"
              className="h-8 pl-8 pr-3 rounded-lg bg-[#141415] border border-white/[0.08] text-[12px] text-[#ededed] w-56"
            />
          </div>
        </div>

        <form onSubmit={handleAddSingle} className="grid grid-cols-1 sm:grid-cols-6 gap-2">
          <input
            required
            placeholder="Category"
            value={newItem.business_category}
            onChange={(e) => setNewItem({ ...newItem, business_category: e.target.value })}
            className="h-9 px-3 rounded-lg bg-[#141415] border border-white/[0.08] text-[12px] text-[#ededed]"
          />
          <input
            required
            placeholder="Code"
            value={newItem.master_code}
            onChange={(e) => setNewItem({ ...newItem, master_code: e.target.value })}
            className="h-9 px-3 rounded-lg bg-[#141415] border border-white/[0.08] text-[12px] text-[#ededed]"
          />
          <input
            required
            placeholder="Item name"
            value={newItem.name}
            onChange={(e) => setNewItem({ ...newItem, name: e.target.value })}
            className="sm:col-span-2 h-9 px-3 rounded-lg bg-[#141415] border border-white/[0.08] text-[12px] text-[#ededed]"
          />
          <input
            placeholder="Sub-category"
            value={newItem.category}
            onChange={(e) => setNewItem({ ...newItem, category: e.target.value })}
            className="h-9 px-3 rounded-lg bg-[#141415] border border-white/[0.08] text-[12px] text-[#ededed]"
          />
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-1.5 h-9 px-3 rounded-lg bg-[#ededed] text-[#141415] text-[12px] font-medium cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" strokeWidth={1.75} />
            Add item
          </button>
        </form>

        <div className="overflow-x-auto max-h-80 overflow-y-auto">
          <table className="w-full text-[13px] text-left">
            <thead>
              <tr className="border-b border-white/[0.08] text-[12px] text-[#85858b]">
                <th className="pb-2 font-normal">Category</th>
                <th className="pb-2 font-normal">Code</th>
                <th className="pb-2 font-normal">Name</th>
                <th className="pb-2 font-normal">Sub-category</th>
                <th className="pb-2 font-normal">Unit</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {masters.map((m) => (
                <tr key={m.id} className="hover:bg-[#232325]/60 transition-colors">
                  <td className="py-2.5 text-[12px] text-[#a1a1a6]">{m.business_category}</td>
                  <td className="py-2.5 font-mono text-[12px] text-[#e5a93c]">{m.master_code}</td>
                  <td className="py-2.5 text-[#ededed]">{m.name}</td>
                  <td className="py-2.5 text-[#a1a1a6]">{m.category}</td>
                  <td className="py-2.5 text-[#85858b]">{m.unit}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function AdminStat({ label, value, note, accent = false }: { label: string; value: string; note: string; accent?: boolean }) {
  return (
    <div className="rounded-xl bg-[#19191b] border border-white/[0.08] p-5 space-y-2">
      <p className="text-[12px] text-[#85858b]">{label}</p>
      <p className={`text-[30px] leading-none font-medium tabular-nums tracking-[-0.02em] ${accent ? "text-[#e5a93c]" : "text-[#ededed]"}`}>
        {value}
      </p>
      <p className="text-[12px] text-[#a1a1a6]">{note}</p>
    </div>
  );
}
