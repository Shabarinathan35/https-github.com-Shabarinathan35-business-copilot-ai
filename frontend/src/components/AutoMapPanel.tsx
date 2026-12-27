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
  RefreshCw,
  Search,
  Upload,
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

// Restrained interactive SKU-to-Master mapping diagram
// Neutral graphite paths; only the hovered/selected path lights up in warm amber
function MatchingDiagram({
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
      <div className="rounded-2xl bg-[#19191b] border border-white/[0.08] p-6 h-full flex flex-col items-center justify-center text-center space-y-2 min-h-[380px]">
        <Layers className="h-6 w-6 text-[#85858b]" strokeWidth={1.5} />
        <p className="text-[14px] font-medium text-[#ededed]">Matching map</p>
        <p className="text-[12px] text-[#85858b] max-w-xs">
          Load sample SKUs, scan a document, or upload a CSV to inspect live connections to your master catalog
        </p>
      </div>
    );
  }

  const rightOrder =
    visible.length === 3 ? [visible[1], visible[0], visible[2]] : [...visible];
  const yCoords =
    visible.length === 1 ? [175] : visible.length === 2 ? [115, 235] : [72, 175, 278];

  const leftIndexById = new Map(visible.map((it, idx) => [it.id, idx]));
  const rightIndexById = new Map(rightOrder.map((it, idx) => [it.id, idx]));

  return (
    <div className="rounded-2xl bg-[#19191b] border border-white/[0.08] p-6 flex flex-col justify-between min-h-[420px]">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-[14px] font-medium text-[#ededed]">Mapping diagram</h2>
        <span className="text-[12px] text-[#85858b]">Hover or click a path</span>
      </div>

      <div className="relative flex-1 flex items-center my-4">
        <svg
          viewBox="0 0 640 350"
          className="w-full h-[320px] overflow-visible select-none"
          role="img"
          aria-label="Supplier SKU to master catalog matching diagram"
        >
          {/* Connection Curves */}
          {visible.map((it) => {
            const li = leftIndexById.get(it.id) ?? 0;
            const ri = rightIndexById.get(it.id) ?? li;
            const y1 = yCoords[li];
            const y2 = yCoords[ri];
            const isActive = selectedId === it.id;
            const isDimmed = selectedId !== null && selectedId !== it.id;
            const pathD = `M 192 ${y1} C 300 ${y1}, 340 ${y2}, 448 ${y2}`;
            return (
              <g
                key={`pipe-${it.id}`}
                onClick={() => onSelect(it.id)}
                className="cursor-pointer"
                style={{ opacity: isDimmed ? 0.25 : 1, transition: "opacity 160ms ease" }}
              >
                <path
                  d={pathD}
                  fill="none"
                  stroke={isActive ? "#e5a93c" : "rgba(237,237,237,0.18)"}
                  strokeWidth={isActive ? 2.5 : 1.5}
                  strokeLinecap="round"
                />
                {isActive && (
                  <path
                    d={pathD}
                    fill="none"
                    stroke="#fef3c7"
                    strokeWidth={1.5}
                    className="animate-path-flow"
                    strokeLinecap="round"
                  />
                )}
              </g>
            );
          })}

          {/* Subtle Method Labels */}
          <g>
            <rect x="262" y="28" width="116" height="24" rx="6" fill="#141415" stroke="rgba(237,237,237,0.08)" />
            <text x="320" y="44" textAnchor="middle" fill="#a1a1a6" fontSize="11">
              Token match
            </text>
          </g>
          <g>
            <rect x="256" y="298" width="128" height="24" rx="6" fill="#141415" stroke="rgba(237,237,237,0.08)" />
            <text x="320" y="314" textAnchor="middle" fill="#a1a1a6" fontSize="11">
              Synonym rules
            </text>
          </g>

          {/* Left Column: Supplier Items */}
          {visible.map((it, idx) => {
            const y = yCoords[idx];
            const active = selectedId === it.id;
            return (
              <g key={`left-${it.id}`} onClick={() => onSelect(it.id)} className="cursor-pointer">
                <rect
                  x="12"
                  y={y - 36}
                  width="180"
                  height="72"
                  rx="10"
                  fill={active ? "#232325" : "#141415"}
                  stroke={active ? "#e5a93c" : "rgba(237,237,237,0.12)"}
                  strokeWidth={active ? 1.5 : 1}
                />
                <text x="26" y={y - 8} fill="#ededed" fontSize="12" fontWeight="500" fontFamily="var(--font-mono), monospace">
                  {it.source_sku.slice(0, 16)}
                </text>
                <text x="26" y={y + 13} fill="#a1a1a6" fontSize="11">
                  {it.source_name.slice(0, 22)}{it.source_name.length > 22 ? "…" : ""}
                </text>
              </g>
            );
          })}

          {/* Right Column: Master Catalog Items */}
          {rightOrder.map((it, idx) => {
            const y = yCoords[idx];
            const pct = Math.round(it.confidence * 100);
            const active = selectedId === it.id;
            return (
              <g key={`right-${it.id}`} onClick={() => onSelect(it.id)} className="cursor-pointer">
                <rect
                  x="448"
                  y={y - 36}
                  width="180"
                  height="72"
                  rx="10"
                  fill={active ? "#232325" : "#141415"}
                  stroke={active ? "#e5a93c" : "rgba(237,237,237,0.12)"}
                  strokeWidth={active ? 1.5 : 1}
                />
                <text x="462" y={y - 10} fill="#e5a93c" fontSize="11" fontWeight="500" fontFamily="var(--font-mono), monospace">
                  {it.master_item ? it.master_item.master_code.slice(0, 16) : "Unmapped"}
                </text>
                <text x="462" y={y + 8} fill="#ededed" fontSize="11">
                  {(it.master_item?.name || "Needs review").slice(0, 21)}
                </text>
                <text x="462" y={y + 24} fill="#85858b" fontSize="10" fontFamily="var(--font-mono), monospace">
                  {pct}% confidence{it.mapping_status === "approved" ? " · approved" : ""}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      <p className="text-[12px] text-[#85858b]">
        Showing top {visible.length} matches on this page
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
        `Loaded ${res.added} new and ${res.updated} updated items in ${res.business_category}`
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
        `Uploaded ${res.added} new and ${res.updated} updated items — ${res.mapping_summary.auto_mapped} auto-mapped`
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
        `Processed ${res.processed} items — ${res.auto_mapped} auto-mapped, ${res.needs_review} need review`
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
        approveAll ? { approve_all_matched: true } : { item_ids: Array.from(checkedIds) }
      );
      setBanner(`Approved ${res.approved_count} matched items`);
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
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-[28px] font-medium tracking-[-0.02em] text-[#ededed]">
            Item mapping
          </h1>
          <p className="text-[13px] text-[#85858b]">
            Align supplier SKUs to your master catalog ·{" "}
            <span className="font-mono text-[#a1a1a6] tabular-nums">
              {(summary.avg_confidence * 100).toFixed(1)}% avg confidence · {unapprovedMatchedCount} pending
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={busy || unapprovedMatchedCount === 0}
            onClick={() => handleBulkApprove(true)}
            className="h-9 px-4 rounded-lg bg-[#ededed] text-[#141415] hover:bg-white text-[13px] font-medium transition-colors cursor-pointer disabled:opacity-45 active:scale-[0.98]"
          >
            Approve all ({unapprovedMatchedCount})
          </button>
          <button
            type="button"
            onClick={() => setShowMasters((s) => !s)}
            className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg border border-white/[0.08] bg-[#19191b] hover:bg-[#232325] text-[13px] font-medium text-[#ededed] transition-colors cursor-pointer"
          >
            <Database className="h-4 w-4 text-[#85858b]" strokeWidth={1.5} />
            Master catalog
          </button>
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

      {/* Main Two-Column Matching Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <div className="lg:col-span-7">
          <MatchingDiagram
            items={mappings}
            selectedId={selectedId}
            onSelect={(id) => setSelectedId((prev) => (prev === id ? null : id))}
          />
        </div>

        <div className="lg:col-span-5 rounded-2xl bg-[#19191b] border border-white/[0.08] p-6 flex flex-col justify-between">
          <div className="space-y-4">
            <div>
              <h2 className="text-[14px] font-medium text-[#ededed]">Match queue</h2>
              <p className="text-[12px] text-[#85858b] mt-0.5">
                Approve or reassign top matches before ingesting
              </p>
            </div>

            {topSpotlight.length === 0 ? (
              <p className="text-[13px] text-[#85858b] py-12 text-center border border-dashed border-white/[0.12] rounded-xl bg-[#141415]">
                No items loaded yet
              </p>
            ) : (
              <div className="divide-y divide-white/[0.06] rounded-xl border border-white/[0.08] bg-[#141415]">
                {topSpotlight.map((row) => {
                  const pct = Math.round(row.confidence * 100);
                  const isSelected = selectedId === row.id;
                  const isChecked = checkedIds.has(row.id);
                  return (
                    <div
                      key={row.id}
                      onMouseEnter={() => setSelectedId(row.id)}
                      onMouseLeave={() => setSelectedId(null)}
                      className={`p-4 space-y-2 transition-colors ${
                        isSelected ? "bg-[#232325]" : "hover:bg-[#19191b]"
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
                            className="accent-[#e5a93c] h-3.5 w-3.5 shrink-0"
                          />
                          <span className="text-[13px] font-medium text-[#ededed] truncate">
                            {row.source_name}
                          </span>
                        </label>
                        <span className="shrink-0 font-mono text-[12px] text-[#e5a93c] tabular-nums">
                          {pct}%
                        </span>
                      </div>

                      <p className="text-[12px] text-[#a1a1a6] flex items-center gap-1.5 pl-5 truncate">
                        <ArrowRight className="h-3 w-3 text-[#85858b] shrink-0" strokeWidth={1.5} />
                        {row.master_item ? (
                          <span>
                            <span className="font-mono text-[#85858b] mr-1.5">{row.master_item.master_code}</span>
                            {row.master_item.name}
                          </span>
                        ) : (
                          "No close master match"
                        )}
                      </p>

                      <div className="flex items-center justify-between gap-2 pl-5 pt-1">
                        <span className="font-mono text-[11px] text-[#85858b] truncate">
                          {row.source_sku}
                        </span>
                        <div className="flex items-center gap-2 shrink-0">
                          {row.mapping_status === "approved" ? (
                            <span className="inline-flex items-center gap-1 text-[12px] text-[#4cc38a]">
                              <Check className="h-3.5 w-3.5" strokeWidth={1.75} /> Approved
                            </span>
                          ) : row.master_item ? (
                            <button
                              type="button"
                              onClick={() => handlePatch(row.id, { mapping_status: "approved" })}
                              className="h-7 px-2.5 rounded-md bg-[#ededed] text-[#141415] hover:bg-white text-[12px] font-medium cursor-pointer transition-colors"
                            >
                              Approve
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handlePatch(row.id, { promote_to_master: true })}
                              className="h-7 px-2.5 rounded-md bg-[#232325] text-[#ededed] border border-white/[0.08] text-[12px] font-medium cursor-pointer"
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
                            className="inline-flex items-center gap-1 h-7 px-2.5 rounded-md border border-white/[0.08] text-[12px] text-[#a1a1a6] hover:text-[#ededed] cursor-pointer transition-colors"
                          >
                            <Pencil className="h-3 w-3" strokeWidth={1.5} />
                            Reassign
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="mt-4 pt-4 border-t border-white/[0.08] space-y-2">
            <p className="text-[12px] text-center text-[#85858b] tabular-nums">
              {checkedIds.size} selected
            </p>
            <button
              type="button"
              disabled={busy || checkedIds.size === 0}
              onClick={() => handleBulkApprove(false)}
              className="w-full h-10 rounded-lg bg-[#ededed] text-[#141415] hover:bg-white text-[13px] font-medium transition-colors cursor-pointer disabled:opacity-45 active:scale-[0.98]"
            >
              Confirm selected matches
            </button>
          </div>
        </div>
      </div>

      {/* Inline Reassign Picker */}
      {reassignItemId !== null && (
        <div className="rounded-2xl bg-[#19191b] border border-[#e5a93c]/40 p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-[14px] font-medium text-[#ededed]">Reassign master item</h3>
            <button
              type="button"
              onClick={() => setReassignItemId(null)}
              className="text-[#85858b] hover:text-[#ededed] cursor-pointer"
            >
              <X className="h-4 w-4" strokeWidth={1.5} />
            </button>
          </div>
          <input
            type="text"
            value={reassignQuery}
            onChange={(e) => setReassignQuery(e.target.value)}
            placeholder="Search master catalog"
            className="w-full h-9 px-3 rounded-lg bg-[#141415] border border-white/[0.08] text-[13px] text-[#ededed] focus:border-[#e5a93c]/60 focus:outline-none"
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-48 overflow-y-auto">
            {reassignResults.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => handlePatch(reassignItemId, { master_item_id: m.id, mapping_status: "approved" })}
                className="text-left rounded-lg bg-[#141415] hover:bg-[#232325] border border-white/[0.08] p-3 text-[12px] cursor-pointer transition-colors"
              >
                <span className="font-mono text-[#e5a93c] text-[11px] block">{m.master_code}</span>
                <span className="text-[#ededed] truncate block mt-0.5">{m.name}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Upload & Category Controls */}
      <div className="rounded-xl bg-[#19191b] border border-white/[0.08] p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={businessCategory}
            onChange={(e) => setBusinessCategory(e.target.value)}
            aria-label="Business category"
            className="h-9 px-3 rounded-lg border border-white/[0.08] bg-[#141415] text-[13px] text-[#ededed]"
          >
            {categories.length === 0 ? (
              <option value="General">General</option>
            ) : (
              categories.map((c) => (
                <option key={c.business_category} value={c.business_category}>
                  {c.business_category} ({c.count.toLocaleString()})
                </option>
              ))
            )}
          </select>

          <select
            value={businessType}
            onChange={(e) => setBusinessType(e.target.value as typeof businessType)}
            className="h-9 px-3 rounded-lg border border-white/[0.08] bg-[#141415] text-[13px] text-[#ededed]"
          >
            <option value="b2b">B2B supplier</option>
            <option value="b2c">B2C retail</option>
            <option value="wholesale">Wholesale</option>
            <option value="retail">Retail</option>
          </select>

          <button
            type="button"
            disabled={busy}
            onClick={handleLoadSample}
            className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-white/[0.08] bg-[#232325] hover:bg-[#2c2c30] text-[13px] text-[#ededed] cursor-pointer transition-colors"
          >
            <Layers className="h-3.5 w-3.5 text-[#a1a1a6]" strokeWidth={1.5} />
            Load sample
          </button>

          <label className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-white/[0.08] bg-[#141415] hover:bg-[#232325] text-[13px] text-[#ededed] cursor-pointer transition-colors">
            <Upload className="h-3.5 w-3.5 text-[#a1a1a6]" strokeWidth={1.5} />
            Upload CSV / Excel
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
          className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg border border-white/[0.08] bg-[#141415] hover:bg-[#232325] text-[13px] text-[#ededed] cursor-pointer disabled:opacity-45 transition-colors"
        >
          <RefreshCw className={`h-3.5 w-3.5 text-[#a1a1a6] ${busy ? "animate-spin" : ""}`} strokeWidth={1.5} />
          Re-run matching
        </button>
      </div>

      {/* Master Catalog Drawer */}
      {showMasters && (
        <div className="rounded-2xl bg-[#19191b] border border-white/[0.08] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-[14px] font-medium text-[#ededed]">
              Master catalog <span className="font-mono text-[#85858b] ml-1">{masterTotal.toLocaleString()}</span>
            </h3>
            <input
              type="text"
              value={masterQuery}
              onChange={(e) => setMasterQuery(e.target.value)}
              placeholder="Search master catalog"
              className="h-8 px-3 rounded-lg bg-[#141415] border border-white/[0.08] text-[12px] text-[#ededed] w-60"
            />
          </div>

          <form onSubmit={handleAddMaster} className="grid grid-cols-1 sm:grid-cols-5 gap-2">
            <input
              required
              placeholder="MST-10001"
              value={newMaster.master_code}
              onChange={(e) => setNewMaster({ ...newMaster, master_code: e.target.value })}
              className="h-8 px-3 rounded-lg bg-[#141415] border border-white/[0.08] text-[12px] text-[#ededed]"
            />
            <input
              required
              placeholder="Master item name"
              value={newMaster.name}
              onChange={(e) => setNewMaster({ ...newMaster, name: e.target.value })}
              className="sm:col-span-2 h-8 px-3 rounded-lg bg-[#141415] border border-white/[0.08] text-[12px] text-[#ededed]"
            />
            <input
              placeholder="Category"
              value={newMaster.category}
              onChange={(e) => setNewMaster({ ...newMaster, category: e.target.value })}
              className="h-8 px-3 rounded-lg bg-[#141415] border border-white/[0.08] text-[12px] text-[#ededed]"
            />
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1 h-8 px-3 rounded-lg bg-[#ededed] text-[#141415] text-[12px] font-medium cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" strokeWidth={1.75} />
              Add
            </button>
          </form>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-60 overflow-y-auto">
            {masters.map((m) => (
              <div key={m.id} className="rounded-lg bg-[#141415] border border-white/[0.08] p-3 text-[12px]">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[#e5a93c]">{m.master_code}</span>
                  <span className="text-[11px] text-[#85858b]">{m.category}</span>
                </div>
                <p className="text-[#ededed] mt-1">{m.name}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Filters & Search */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {[
            { key: "all", label: "All", count: summary.total },
            { key: "auto_mapped", label: "Auto-mapped", count: summary.auto_mapped },
            { key: "needs_review", label: "Review", count: summary.needs_review },
            { key: "approved", label: "Approved", count: summary.approved },
            { key: "unmapped", label: "Unmapped", count: summary.unmapped },
          ].map((f) => (
            <button
              key={f.key}
              type="button"
              onClick={() => {
                setFilter(f.key);
                setPage(0);
              }}
              className={`h-8 px-3 rounded-lg text-[12px] font-medium transition-colors cursor-pointer ${
                filter === f.key
                  ? "bg-[#232325] text-[#ededed] border border-white/[0.12]"
                  : "bg-transparent border border-white/[0.06] text-[#85858b] hover:text-[#ededed]"
              }`}
            >
              {f.label} <span className="font-mono ml-1 tabular-nums opacity-80">{f.count}</span>
            </button>
          ))}
        </div>

        <div className="relative">
          <Search className="h-3.5 w-3.5 text-[#85858b] absolute left-3 top-2.5" strokeWidth={1.5} />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setPage(0);
            }}
            placeholder="Filter items"
            className="h-8 pl-8 pr-3 rounded-lg bg-[#19191b] border border-white/[0.08] text-[12px] text-[#ededed] placeholder:text-[#85858b] w-56 focus:border-[#e5a93c]/60 focus:outline-none"
          />
        </div>
      </div>

      {/* Paginated Catalog Table */}
      {mappings.length > 0 && (
        <div className="rounded-2xl bg-[#19191b] border border-white/[0.08] p-5 space-y-4">
          <div className="overflow-x-auto">
            <table className="w-full text-[13px] text-left">
              <thead>
                <tr className="border-b border-white/[0.08] text-[12px] text-[#85858b]">
                  <th className="pb-2.5 font-normal">Source SKU</th>
                  <th className="pb-2.5 font-normal">Incoming item</th>
                  <th className="pb-2.5 font-normal">Master match</th>
                  <th className="pb-2.5 font-normal text-right">Score</th>
                  <th className="pb-2.5 font-normal text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {mappings.map((row) => {
                  const pct = Math.round(row.confidence * 100);
                  return (
                    <tr key={row.id} className="hover:bg-[#232325]/60 transition-colors">
                      <td className="py-2.5 font-mono text-[12px] text-[#85858b] whitespace-nowrap">{row.source_sku}</td>
                      <td className="py-2.5 text-[#ededed]">{row.source_name}</td>
                      <td className="py-2.5 text-[#a1a1a6]">
                        {row.master_item ? (
                          <span>
                            <span className="font-mono text-[12px] text-[#e5a93c] mr-2">{row.master_item.master_code}</span>
                            {row.master_item.name}
                          </span>
                        ) : (
                          <span className="text-[#85858b]">Unmapped</span>
                        )}
                      </td>
                      <td className="py-2.5 text-right font-mono text-[12px] tabular-nums text-[#ededed]">{pct}%</td>
                      <td className="py-2.5 text-right space-x-3 whitespace-nowrap text-[12px]">
                        {row.mapping_status === "approved" ? (
                          <span className="text-[#4cc38a]">Approved</span>
                        ) : row.master_item ? (
                          <button
                            type="button"
                            onClick={() => handlePatch(row.id, { mapping_status: "approved" })}
                            className="text-[#ededed] hover:text-[#4cc38a] cursor-pointer"
                          >
                            Approve
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handlePatch(row.id, { promote_to_master: true })}
                            className="text-[#ededed] hover:text-[#e5a93c] cursor-pointer"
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
                          className="text-[#85858b] hover:text-[#ededed] cursor-pointer"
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

          <div className="flex items-center justify-between pt-2 text-[12px] text-[#85858b]">
            <span className="tabular-nums">
              {page * PAGE_SIZE + 1}–{Math.min((page + 1) * PAGE_SIZE, filteredTotal)} of {filteredTotal.toLocaleString()}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page === 0}
                onClick={() => setPage((p) => Math.max(0, p - 1))}
                className="inline-flex items-center gap-1 h-8 px-3 rounded-lg bg-[#141415] border border-white/[0.08] text-[#ededed] disabled:opacity-40 cursor-pointer"
              >
                <ChevronLeft className="h-3.5 w-3.5" strokeWidth={1.5} /> Prev
              </button>
              <span className="font-mono tabular-nums">
                {page + 1} / {totalPages}
              </span>
              <button
                type="button"
                disabled={page + 1 >= totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="inline-flex items-center gap-1 h-8 px-3 rounded-lg bg-[#141415] border border-white/[0.08] text-[#ededed] disabled:opacity-40 cursor-pointer"
              >
                Next <ChevronRight className="h-3.5 w-3.5" strokeWidth={1.5} />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
