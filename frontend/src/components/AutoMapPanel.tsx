"use client";

import { useCallback, useEffect, useState } from "react";
import {
  ArrowRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Database,
  Layers,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Upload,
  Wand2,
  X,
} from "lucide-react";
import {
  api,
  type AutoMapSummary,
  type BusinessCategoryCount,
  type MasterItem,
  type OrgItemInput,
  type OrgItemMapping,
} from "@/lib/api";

interface AutoMapPanelProps {
  token: string;
  initialCategory?: string;
}

const PAGE_SIZE = 50;

const SAMPLE_ITEMS_BY_TYPE: Record<string, OrgItemInput[]> = {
  b2b: [
    {
      source_sku: "SUP-WL-MS-10",
      source_name: "WL Optical Mouse Bulk",
      source_category: "Electronics",
      source_unit: "box",
      source_description: "2.4ghz wireless optical mouse",
    },
    {
      source_sku: "SUP-ERGO-CHR",
      source_name: "Ergo Mesh Office Chair",
      source_category: "Furniture",
      source_unit: "pcs",
      source_description: "ergonomic mesh office chair",
    },
    {
      source_sku: "SUP-USBC-DNG",
      source_name: "USB-C Multiport Dongle",
      source_category: "Accessories",
      source_unit: "pcs",
      source_description: "usb-c multiport hub adapter",
    },
  ],
  b2c: [
    {
      source_sku: "RET-DOLO-650",
      source_name: "dolo tab 650",
      source_category: "Analgesic",
      source_unit: "tab",
      source_description: "paracetamol 650mg",
    },
    {
      source_sku: "RET-AUG-625",
      source_name: "augmentin 625 tab",
      source_category: "Antibiotic",
      source_unit: "tabs",
      source_description: "amoxicillin clavulanate",
    },
    {
      source_sku: "RET-PAN-D",
      source_name: "pan d cap",
      source_category: "Gastro",
      source_unit: "cap",
      source_description: "pantoprazole domperidone",
    },
  ],
};

// Interactive 3D Neural Energy Conduit Workspace (inspired by Reference Image 2)
function Matching3DWorkspace({
  items,
  selectedId,
  onSelect,
}: {
  items: OrgItemMapping[];
  selectedId: number | null;
  onSelect: (id: number) => void;
}) {
  const visible = items.slice(0, 3);
  if (visible.length === 0) {
    return (
      <div className="rounded-2xl bg-[#130D21]/95 border border-white/15 p-6 h-full flex flex-col items-center justify-center text-center space-y-3 min-h-[380px]">
        <Sparkles className="h-9 w-9 text-purple-300" />
        <p className="text-sm font-bold text-white">3D Matching Workspace</p>
        <p className="text-xs text-slate-400 max-w-xs">
          Load supplier SKUs, scan an invoice, or upload a CSV/Excel file to visualize live semantic connections into your Master Catalog.
        </p>
      </div>
    );
  }

  // Order right-side targets with a subtle crossing curve for visual depth when >= 3 items
  const rightOrder =
    visible.length === 3 ? [visible[1], visible[0], visible[2]] : [...visible];

  const yCoords =
    visible.length === 1
      ? [180]
      : visible.length === 2
      ? [120, 240]
      : [76, 180, 284];

  const leftIndexById = new Map(visible.map((it, idx) => [it.id, idx]));
  const rightIndexById = new Map(rightOrder.map((it, idx) => [it.id, idx]));

  return (
    <div className="rounded-2xl bg-gradient-to-br from-[#160F26] via-[#100A1D] to-[#1A102B] border border-white/15 p-5 sm:p-6 shadow-[0_0_40px_-12px_rgba(168,85,247,0.35)] flex flex-col justify-between min-h-[420px] relative overflow-hidden">
      <div className="flex items-center justify-between gap-2 z-10">
        <h3 className="text-xs sm:text-sm font-bold uppercase tracking-wider text-white flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-purple-300" /> 3D Matching Workspace
        </h3>
        <span className="text-[10px] font-mono text-amber-200 px-2.5 py-0.5 rounded-full bg-amber-500/15 border border-amber-400/30">
          Hover or click a path
        </span>
      </div>

      {/* Interactive SVG Diagram with Curved Glowing Pipes */}
      <div className="relative flex-1 flex items-center my-3">
        <svg
          viewBox="0 0 640 360"
          className="w-full h-[330px] overflow-visible select-none"
          role="img"
          aria-label="Interactive AI Item Matching Diagram"
        >
          <defs>
            <linearGradient id="pipeGrad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#A855F7" stopOpacity="0.95" />
              <stop offset="50%" stopColor="#E879F9" stopOpacity="0.95" />
              <stop offset="100%" stopColor="#F59E0B" stopOpacity="0.95" />
            </linearGradient>
            <filter id="glowSoft" x="-30%" y="-30%" width="160%" height="160%">
              <feGaussianBlur stdDeviation="5" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          {/* Subtle ambient radial aura at center */}
          <circle cx="320" cy="180" r="110" fill="rgba(168,85,247,0.12)" />

          {/* Curved energy pipes connecting Left Source -> Right Master */}
          {visible.map((it) => {
            const li = leftIndexById.get(it.id) ?? 0;
            const ri = rightIndexById.get(it.id) ?? li;
            const y1 = yCoords[li];
            const y2 = yCoords[ri];
            const active = selectedId === null || selectedId === it.id;
            const pathD = `M 192 ${y1} C 300 ${y1}, 340 ${y2}, 448 ${y2}`;
            return (
              <g
                key={`pipe-${it.id}`}
                onClick={() => onSelect(it.id)}
                className="cursor-pointer transition-opacity duration-200"
                style={{ opacity: active ? 1 : 0.25 }}
              >
                {/* Thick glassmorphic conduit glow */}
                <path
                  d={pathD}
                  fill="none"
                  stroke="url(#pipeGrad)"
                  strokeWidth={selectedId === it.id ? 18 : 13}
                  strokeLinecap="round"
                  opacity={selectedId === it.id ? 0.42 : 0.2}
                  filter="url(#glowSoft)"
                />
                {/* Core bright tube */}
                <path
                  d={pathD}
                  fill="none"
                  stroke="url(#pipeGrad)"
                  strokeWidth={selectedId === it.id ? 4.5 : 3}
                  strokeLinecap="round"
                />
                {/* Animated pulsing energy line */}
                <path
                  d={pathD}
                  fill="none"
                  stroke="#FEF3C7"
                  strokeWidth={selectedId === it.id ? 2.5 : 1.8}
                  className="animate-energy-flow"
                  strokeLinecap="round"
                />
              </g>
            );
          })}

          {/* Floating Engine Tag Badges */}
          <g>
            <rect x="260" y="34" width="120" height="26" rx="8" fill="#1C142B" stroke="rgba(192,132,252,0.5)" />
            <text x="320" y="51" textAnchor="middle" fill="#E9D5FF" fontSize="11" fontWeight="600">
              Semantic Score
            </text>
          </g>
          <g>
            <rect x="255" y="102" width="130" height="26" rx="8" fill="#1C142B" stroke="rgba(251,191,36,0.45)" />
            <text x="320" y="119" textAnchor="middle" fill="#FDE68A" fontSize="11" fontWeight="600">
              AI Similarity Engine
            </text>
          </g>
          <g>
            <rect x="258" y="302" width="124" height="26" rx="8" fill="#1C142B" stroke="rgba(251,191,36,0.45)" />
            <text x="320" y="319" textAnchor="middle" fill="#FDE68A" fontSize="11" fontWeight="600">
              Synonym Mapping
            </text>
          </g>

          {/* Left Column: Incoming Org SKUs */}
          {visible.map((it, idx) => {
            const y = yCoords[idx];
            const active = selectedId === it.id;
            return (
              <g
                key={`left-${it.id}`}
                onClick={() => onSelect(it.id)}
                className="cursor-pointer"
              >
                <rect
                  x="12"
                  y={y - 38}
                  width="180"
                  height="76"
                  rx="14"
                  fill={active ? "#261842" : "#1A122B"}
                  stroke={active ? "#C084FC" : "rgba(168,85,247,0.55)"}
                  strokeWidth={active ? 2.2 : 1.3}
                />
                <circle cx="30" cy={y - 12} r="4" fill="#D8B4FE" />
                <text x="42" y={y - 8} fill="#FFFFFF" fontSize="12" fontWeight="700">
                  {it.source_sku.slice(0, 16)}
                </text>
                <text x="26" y={y + 12} fill="#CBD5E1" fontSize="10.5">
                  ({it.source_name.slice(0, 22)}{it.source_name.length > 22 ? "…" : ""})
                </text>
              </g>
            );
          })}

          {/* Right Column: Canonical Master Items */}
          {rightOrder.map((it, idx) => {
            const y = yCoords[idx];
            const pct = Math.round(it.confidence * 100);
            const active = selectedId === it.id;
            return (
              <g
                key={`right-${it.id}`}
                onClick={() => onSelect(it.id)}
                className="cursor-pointer"
              >
                <rect
                  x="448"
                  y={y - 38}
                  width="180"
                  height="76"
                  rx="14"
                  fill={active ? "#2B2118" : "#1D1624"}
                  stroke={active ? "#FBBF24" : "rgba(245,158,11,0.55)"}
                  strokeWidth={active ? 2.2 : 1.3}
                />
                <text x="462" y={y - 12} fill="#FDE68A" fontSize="11.5" fontWeight="700">
                  → {it.master_item ? it.master_item.master_code.slice(0, 15) : "Unmapped"}
                </text>
                <text x="462" y={y + 6} fill="#E2E8F0" fontSize="10">
                  ({(it.master_item?.name || "Needs review").slice(0, 22)})
                </text>
                <rect x="462" y={y + 14} width="76" height="17" rx="6" fill="rgba(245,158,11,0.2)" stroke="rgba(251,191,36,0.4)" />
                <text x="500" y={y + 26} textAnchor="middle" fill="#FDE68A" fontSize="9.5" fontWeight="700">
                  {pct}% Match
                </text>
                {/* Check badge */}
                <circle cx="614" cy={y - 26} r="9" fill="#1F1A2E" stroke="#FBBF24" strokeWidth="1.2" />
                <text x="614" y={y - 22} textAnchor="middle" fill="#FDE68A" fontSize="10" fontWeight="700">
                  {it.mapping_status === "approved" ? "✓" : "•"}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      <p className="text-[11px] text-slate-400 text-center">
        Showing top {visible.length} active mappings • Full catalog of {items.length} loaded on this page
      </p>
    </div>
  );
}

export function AutoMapPanel({ token, initialCategory }: AutoMapPanelProps) {
  const [categories, setCategories] = useState<BusinessCategoryCount[]>([]);
  const [businessCategory, setBusinessCategory] = useState<string>(initialCategory || "Pharmacy");
  const [masters, setMasters] = useState<MasterItem[]>([]);
  const [masterTotal, setMasterTotal] = useState(0);
  const [masterQuery, setMasterQuery] = useState("");

  const [mappings, setMappings] = useState<OrgItemMapping[]>([]);
  const [filteredTotal, setFilteredTotal] = useState(0);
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
  const [searchQuery, setSearchQuery] = useState("");
  const [page, setPage] = useState(0);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [checkedIds, setCheckedIds] = useState<Set<number>>(new Set());

  const [reassignItemId, setReassignItemId] = useState<number | null>(null);
  const [reassignQuery, setReassignQuery] = useState("");
  const [reassignResults, setReassignResults] = useState<MasterItem[]>([]);

  const [busy, setBusy] = useState(false);
  const [banner, setBanner] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showMasters, setShowMasters] = useState(false);
  const [newMaster, setNewMaster] = useState({ master_code: "", name: "", category: "General", unit: "pcs" });

  useEffect(() => {
    if (initialCategory) setBusinessCategory(initialCategory);
  }, [initialCategory]);

  const loadCategories = useCallback(async () => {
    try {
      const res = await api.businessCategories(token);
      setCategories(res.categories);
      if (res.categories.length > 0 && !res.categories.some((c) => c.business_category === businessCategory)) {
        setBusinessCategory(res.categories[0].business_category);
      }
    } catch {
      // ignore
    }
  }, [token, businessCategory]);

  const loadMappings = useCallback(async () => {
    try {
      const mapRes = await api.mappings(token, filter, searchQuery, PAGE_SIZE, page * PAGE_SIZE, "");
      setMappings(mapRes.mappings);
      setFilteredTotal(mapRes.filtered_total);
      setSummary(mapRes.summary);
      setCheckedIds(
        new Set(
          mapRes.mappings
            .filter((m) => m.master_item && m.mapping_status !== "approved")
            .slice(0, 10)
            .map((m) => m.id)
        )
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load mappings");
    }
  }, [token, filter, searchQuery, page]);

  const loadMasters = useCallback(async () => {
    try {
      const mRes = await api.masterItems(token, masterQuery, 60, businessCategory);
      setMasters(mRes.items);
      setMasterTotal(mRes.total);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load master items");
    }
  }, [token, masterQuery, businessCategory]);

  useEffect(() => {
    loadCategories();
  }, [loadCategories]);

  useEffect(() => {
    loadMappings();
  }, [loadMappings]);

  useEffect(() => {
    loadMasters();
  }, [loadMasters]);

  // Search master items inside Reassign modal
  useEffect(() => {
    if (reassignItemId === null) return;
    let cancelled = false;
    api
      .masterItems(token, reassignQuery, 20, businessCategory)
      .then((res) => {
        if (!cancelled) setReassignResults(res.items);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [reassignItemId, reassignQuery, businessCategory, token]);

  async function handleLoadSample() {
    setBusy(true);
    setError(null);
    setBanner(null);
    try {
      const sampleKey = businessType === "b2c" || businessType === "retail" ? "b2c" : "b2b";
      const res = await api.loadOrgItems(token, {
        business_category: businessCategory,
        business_type: businessType,
        auto_run: true,
        items: SAMPLE_ITEMS_BY_TYPE[sampleKey],
      });
      setBanner(
        `Loaded ${res.added} new & ${res.updated} updated ${res.business_category} items • Auto-mapped: ${res.mapping_summary.auto_mapped}, Needs review: ${res.mapping_summary.needs_review}`
      );
      setPage(0);
      await loadMappings();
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
      const res = await api.uploadOrgItems(token, file, businessCategory, businessType, true);
      setBanner(
        `Uploaded ${res.added} new & ${res.updated} updated ${res.business_category} items • Auto-mapped: ${res.mapping_summary.auto_mapped}`
      );
      setPage(0);
      await loadMappings();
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
      const res = await api.runAutoMap(token, true, "");
      setBanner(
        `AI Automapper processed ${res.processed} items: ${res.auto_mapped} auto-mapped, ${res.needs_review} needs review, ${res.unmapped} unmapped.`
      );
      await loadMappings();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Automap run failed");
    } finally {
      setBusy(false);
    }
  }

  async function handleBulkApprove(approveAll: boolean) {
    setBusy(true);
    setError(null);
    try {
      const res = await api.bulkApproveMappings(
        token,
        approveAll
          ? { approve_all_matched: true }
          : { item_ids: Array.from(checkedIds) }
      );
      setBanner(`Approved & ingested ${res.approved_count} matched items into your Master Catalog list.`);
      await loadMappings();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Bulk approve failed");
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
      setReassignItemId(null);
      await Promise.all([loadMappings(), loadMasters()]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update mapping");
    }
  }

  async function handleAddMaster(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await api.createMasterItem(token, {
        business_category: businessCategory,
        ...newMaster,
        description: newMaster.name,
      });
      setNewMaster({ master_code: "", name: "", category: "General", unit: "pcs" });
      await Promise.all([loadMasters(), loadCategories()]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add master item");
    }
  }

  const unapprovedMatchedCount = summary.auto_mapped + summary.needs_review;
  const topSpotlight = mappings.slice(0, 3);
  const totalPages = Math.max(1, Math.ceil(filteredTotal / PAGE_SIZE));

  return (
    <div className="space-y-6">
      {/* Header matching Reference Image 2 */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-white">
              AI Item Automapping &amp; Master Catalog Matching
            </h1>
            <span className="px-3 py-1 rounded-full bg-white/5 border border-white/15 text-[11px] font-semibold text-purple-200">
              {(summary.avg_confidence * 100).toFixed(1)}% Confidence • {unapprovedMatchedCount} Unapproved Matches
            </span>
          </div>
          <p className="text-xs sm:text-sm text-slate-400">
            Align newly extracted supplier SKUs to canonical Master Catalog items using 3D semantic matching, then approve directly to inventory.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={busy || unapprovedMatchedCount === 0}
            onClick={() => handleBulkApprove(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-purple-600 via-fuchsia-500 to-amber-400 hover:brightness-110 text-white text-xs font-bold shadow-[0_0_24px_-6px_rgba(168,85,247,0.7)] cursor-pointer disabled:opacity-45"
          >
            Approve All ({unapprovedMatchedCount} Mappings)
          </button>
          <button
            type="button"
            onClick={() => setShowMasters((s) => !s)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-white/15 bg-white/5 hover:bg-white/10 text-xs font-semibold text-slate-200 cursor-pointer"
          >
            <Database className="h-3.5 w-3.5 text-purple-300" />
            Master Catalog Settings
          </button>
        </div>
      </div>

      {banner && (
        <div className="rounded-xl bg-emerald-500/15 border border-emerald-400/30 px-4 py-2.5 text-xs text-emerald-200">
          {banner}
        </div>
      )}
      {error && (
        <div className="rounded-xl bg-rose-500/15 border border-rose-400/30 px-4 py-2.5 text-xs text-rose-200">
          {error}
        </div>
      )}

      {/* MAIN TWO-COLUMN 3D MATCHING WORKSPACE + INGESTION LIST (Reference Image 2!) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <div className="lg:col-span-7">
          <Matching3DWorkspace
            items={mappings}
            selectedId={selectedId}
            onSelect={(id) => setSelectedId((prev) => (prev === id ? null : id))}
          />
        </div>

        <div className="lg:col-span-5 rounded-2xl bg-[#130D21]/95 border border-white/15 p-5 sm:p-6 flex flex-col justify-between shadow-xl">
          <div className="space-y-3">
            <div>
              <h2 className="text-sm font-bold uppercase tracking-wider text-white">
                MASTER ITEM MATCHES &amp; INGESTION LIST
              </h2>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Review matched items to ingest into Master Catalog list
              </p>
            </div>

            {topSpotlight.length === 0 ? (
              <p className="text-xs text-slate-400 py-10 text-center border border-dashed border-white/15 rounded-xl">
                No supplier items yet. Upload CSV/Excel or load sample items below.
              </p>
            ) : (
              <div className="space-y-3">
                {topSpotlight.map((row) => {
                  const pct = Math.round(row.confidence * 100);
                  const isSelected = selectedId === row.id;
                  const isChecked = checkedIds.has(row.id);
                  return (
                    <div
                      key={row.id}
                      onMouseEnter={() => setSelectedId(row.id)}
                      onMouseLeave={() => setSelectedId(null)}
                      className={`rounded-xl p-4 border transition space-y-2 ${
                        isSelected
                          ? "bg-[#22173A] border-amber-300/60 shadow-[0_0_24px_-8px_rgba(245,158,11,0.5)]"
                          : "bg-[#1A132B]/90 border-white/15 hover:border-purple-400/50"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <label className="flex items-center gap-2 min-w-0 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() => {
                              const next = new Set(checkedIds);
                              if (next.has(row.id)) next.delete(row.id);
                              else next.add(row.id);
                              setCheckedIds(next);
                            }}
                            className="accent-purple-500 h-3.5 w-3.5 shrink-0"
                          />
                          <span className="text-xs font-bold text-white truncate">
                            {row.source_sku} • {row.source_name}
                          </span>
                        </label>
                        <span className="shrink-0 px-2 py-0.5 rounded-full bg-amber-500/15 border border-amber-400/40 text-[10px] font-bold text-amber-200">
                          {pct}% Match
                        </span>
                      </div>

                      <p className="text-xs text-purple-100 flex items-center gap-1.5 pl-5 truncate">
                        <ArrowRight className="h-3 w-3 text-amber-300 shrink-0" />
                        {row.master_item
                          ? `${row.master_item.master_code} • ${row.master_item.name}`
                          : "No close master match yet"}
                      </p>

                      <div className="flex items-center justify-between gap-2 pl-5 pt-1">
                        <span className="text-[10px] text-slate-400 truncate">
                          Category: {row.business_category} • {row.source_unit}
                        </span>
                        <div className="flex items-center gap-1.5 shrink-0">
                          {row.mapping_status === "approved" ? (
                            <span className="px-2.5 py-1 rounded-lg bg-emerald-500/20 border border-emerald-400/30 text-[11px] font-semibold text-emerald-300">
                              ✓ Approved
                            </span>
                          ) : row.master_item ? (
                            <button
                              type="button"
                              onClick={() => handlePatch(row.id, { mapping_status: "approved" })}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-gradient-to-r from-purple-600 to-amber-500 text-white text-[11px] font-bold cursor-pointer hover:brightness-110"
                            >
                              <Check className="h-3 w-3" /> Approve
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handlePatch(row.id, { promote_to_master: true })}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-purple-600 text-white text-[11px] font-bold cursor-pointer"
                            >
                              <Plus className="h-3 w-3" /> Promote
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              setReassignItemId(row.id);
                              setReassignQuery(row.source_name.split(" ")[0] || "");
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 text-[11px] font-semibold text-slate-200 cursor-pointer"
                          >
                            <Pencil className="h-3 w-3" /> Reassign
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="mt-4 pt-4 border-t border-white/10 space-y-2">
            <p className="text-[11px] text-center text-emerald-300 font-medium">
              ✓ {checkedIds.size} item(s) selected for catalog ingestion
            </p>
            <button
              type="button"
              disabled={busy || checkedIds.size === 0}
              onClick={() => handleBulkApprove(false)}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-gradient-to-r from-purple-600 via-fuchsia-500 to-amber-400 hover:brightness-110 text-white text-xs sm:text-sm font-bold shadow-[0_0_24px_-6px_rgba(168,85,247,0.7)] cursor-pointer disabled:opacity-45"
            >
              <Sparkles className="h-4 w-4" /> Confirm &amp; Ingest Selected Items to Master Catalog List
            </button>
          </div>
        </div>
      </div>

      {/* Inline Reassign Master Item Picker */}
      {reassignItemId !== null && (
        <div className="rounded-2xl bg-[#181029] border border-amber-300/45 p-5 space-y-3 shadow-2xl">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-white">Reassign to Different Master Catalog Item</h3>
            <button
              type="button"
              onClick={() => setReassignItemId(null)}
              className="text-slate-400 hover:text-white cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <input
            type="text"
            value={reassignQuery}
            onChange={(e) => setReassignQuery(e.target.value)}
            placeholder="Search Master Catalog..."
            className="w-full px-3.5 py-2 rounded-xl bg-white/5 border border-white/15 text-xs text-white"
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-48 overflow-y-auto">
            {reassignResults.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => handlePatch(reassignItemId, { master_item_id: m.id, mapping_status: "approved" })}
                className="text-left rounded-xl bg-white/5 hover:bg-purple-500/25 border border-white/10 p-2.5 text-xs cursor-pointer"
              >
                <span className="font-mono text-amber-300 text-[10px] block">{m.master_code}</span>
                <span className="font-semibold text-white truncate block">{m.name}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Action Controls Bar (Dynamic Category + B2B/B2C + Upload + Re-run) */}
      <div className="rounded-2xl bg-[#130D21]/90 border border-white/15 p-5 shadow-xl flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={businessCategory}
            onChange={(e) => setBusinessCategory(e.target.value)}
            aria-label="Business category"
            className="px-3 py-2 rounded-xl border border-amber-400/40 bg-[#1B132D] text-xs font-semibold text-amber-200"
          >
            {categories.length === 0 ? (
              <option value="General">General</option>
            ) : (
              categories.map((c) => (
                <option key={c.business_category} value={c.business_category}>
                  {c.business_category} ({c.count.toLocaleString()} master)
                </option>
              ))
            )}
          </select>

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
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-purple-500/20 hover:bg-purple-500/30 border border-purple-400/30 text-xs font-semibold text-purple-200 cursor-pointer"
          >
            <Layers className="h-3.5 w-3.5" /> Load Sample {businessType.toUpperCase()}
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
        </div>

        <button
          type="button"
          disabled={busy || summary.total === 0}
          onClick={handleRunAutoMap}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-amber-300/30 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
        >
          <Wand2 className={`h-3.5 w-3.5 text-amber-300 ${busy ? "animate-spin" : ""}`} />
          Re-run AI Automap
        </button>
      </div>

      {/* Master Catalog Drawer */}
      {showMasters && (
        <div className="rounded-2xl bg-[#100A1C] text-white p-5 border border-purple-400/25 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold">Canonical Master Catalog ({masterTotal.toLocaleString()} items)</h3>
            <input
              type="text"
              value={masterQuery}
              onChange={(e) => setMasterQuery(e.target.value)}
              placeholder="Search master catalog..."
              className="px-3 py-1.5 rounded-lg bg-white/5 border border-white/15 text-xs text-white w-64"
            />
          </div>

          <form onSubmit={handleAddMaster} className="grid grid-cols-1 sm:grid-cols-5 gap-2">
            <input
              required
              placeholder="MST-10001"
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

      {/* Filter Pills + Search + Paginated Full Catalog (50/page for 1,000+ speed) */}
      <div className="flex flex-wrap items-center justify-between gap-3">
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
              onClick={() => {
                setFilter(f.key);
                setPage(0);
              }}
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

        <div className="relative">
          <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setPage(0);
            }}
            placeholder="Filter org items (e.g. dolo, mouse)..."
            className="pl-8 pr-3 py-1.5 rounded-xl bg-white/5 border border-white/15 text-xs text-white placeholder:text-slate-400 w-60 focus:border-purple-400 focus:outline-none"
          />
        </div>
      </div>

      {mappings.length > 0 && (
        <div className="rounded-2xl bg-[#130D21]/90 border border-white/15 p-4 space-y-3">
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="border-b border-white/10 text-slate-400">
                  <th className="pb-2">Source SKU</th>
                  <th className="pb-2">Incoming Item</th>
                  <th className="pb-2">Master Match</th>
                  <th className="pb-2 text-right">Score</th>
                  <th className="pb-2 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {mappings.map((row) => {
                  const pct = Math.round(row.confidence * 100);
                  return (
                    <tr key={row.id} className="hover:bg-white/5">
                      <td className="py-2 font-mono text-purple-300 whitespace-nowrap">{row.source_sku}</td>
                      <td className="py-2 font-medium text-white">{row.source_name}</td>
                      <td className="py-2 text-slate-300">
                        {row.master_item ? (
                          <span>
                            <strong className="text-amber-300 font-mono mr-1.5">{row.master_item.master_code}</strong>
                            {row.master_item.name}
                          </span>
                        ) : (
                          <span className="text-slate-500">Unmapped</span>
                        )}
                      </td>
                      <td className="py-2 text-right font-mono tabular-nums text-white">{pct}%</td>
                      <td className="py-2 text-right space-x-2 whitespace-nowrap">
                        {row.mapping_status === "approved" ? (
                          <span className="text-emerald-300 font-semibold">Approved</span>
                        ) : row.master_item ? (
                          <button
                            type="button"
                            onClick={() => handlePatch(row.id, { mapping_status: "approved" })}
                            className="text-emerald-300 hover:underline font-semibold cursor-pointer"
                          >
                            Approve
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handlePatch(row.id, { promote_to_master: true })}
                            className="text-purple-300 hover:underline font-semibold cursor-pointer"
                          >
                            Promote
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setReassignItemId(row.id);
                            setReassignQuery(row.source_name.split(" ")[0] || "");
                          }}
                          className="text-amber-300 hover:underline cursor-pointer"
                        >
                          Reassign
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="flex items-center justify-between pt-2 text-xs text-slate-300">
            <span>
              Showing {page * PAGE_SIZE + 1}–{Math.min((page + 1) * PAGE_SIZE, filteredTotal)} of{" "}
              {filteredTotal.toLocaleString()} items
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page === 0}
                onClick={() => setPage((p) => Math.max(0, p - 1))}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white/5 border border-white/15 disabled:opacity-40 cursor-pointer"
              >
                <ChevronLeft className="h-3.5 w-3.5" /> Prev
              </button>
              <span className="font-mono">
                Page {page + 1} / {totalPages}
              </span>
              <button
                type="button"
                disabled={page + 1 >= totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white/5 border border-white/15 disabled:opacity-40 cursor-pointer"
              >
                Next <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
