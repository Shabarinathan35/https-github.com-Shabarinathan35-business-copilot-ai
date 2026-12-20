export interface AuthResponse {
  access_token: string;
  token_type: string;
}

export interface SalesDashboard {
  total_revenue: number;
  orders: number;
  by_store: { store: string; revenue: number }[];
  by_day: { date: string; revenue: number }[];
}

export interface InventoryItem {
  sku: string;
  name: string;
  stock: number;
  reorder_level: number;
}

export interface PendingOrder {
  order_id: string;
  store: string;
  status: string;
  amount: number;
  order_date: string;
}

export interface ChatResult {
  answer: string;
  sql: string | null;
  rows: Record<string, unknown>[];
  latency_ms: number;
}

export interface ChatHistoryItem {
  question: string;
  answer: string;
  sql: string | null;
}

export interface UploadOrdersResult {
  added: number;
  skipped: number;
}

export interface UploadProductsResult {
  added: number;
  updated: number;
}

export interface MasterItem {
  id: number;
  business_category: string;
  master_code: string;
  name: string;
  category: string;
  unit: string;
  description: string;
}

export interface BusinessCategoryCount {
  business_category: string;
  count: number;
}

export interface AdminOverview {
  total_masters: number;
  total_orgs: number;
  total_users: number;
  total_mappings: number;
  auto_mapped_total: number;
  categories: BusinessCategoryCount[];
}

export interface OrgItemMapping {
  id: number;
  business_category: string;
  business_type: string;
  source_sku: string;
  source_name: string;
  source_category: string;
  source_unit: string;
  source_description: string;
  master_item: MasterItem | null;
  confidence: number;
  mapping_status: "unmapped" | "auto_mapped" | "needs_review" | "approved" | "rejected";
  match_reason: string;
}

export interface AutoMapSummary {
  total: number;
  auto_mapped: number;
  needs_review: number;
  approved: number;
  unmapped: number;
  avg_confidence: number;
}

export interface ExtractionSuggestionPill {
  label: string;
  action: "extract" | "ask";
  query: string;
}

export interface ExtractionProfile {
  document_type: string;
  suggested_fields: string[];
  clarifying_question: string;
  suggestion_pills: ExtractionSuggestionPill[];
  quality: {
    row_count: number;
    column_count: number;
    garbled_name_pct: number;
    engine_used: string;
    notes: string[];
    balance_audit?: { total_rows?: number; mismatches?: number; balanced_pct?: number };
    zero_stock_count?: number;
    total_closing?: number;
  };
}

export interface ExtractionUploadResult {
  session_id: number;
  filename: string;
  file_type: string;
  extraction_engine: string;
  detected_columns: string[];
  suggested_fields: string[];
  presets: Record<string, string[]>;
  row_count: number;
  preview_rows: Record<string, string>[];
  raw_text_preview: string;
  profile?: ExtractionProfile;
}

export interface ExtractionOutputResult {
  session_id: number;
  filename: string;
  extraction_engine: string;
  detected_columns: string[];
  fields: string[];
  field_mapping: Record<string, string | null>;
  total_rows: number;
  totals: Record<string, number>;
  rows: Record<string, string | number>[];
  schema_valid_count?: number;
  schema_invalid_count?: number;
  schema_accuracy_pct?: number;
  validation_engine?: string;
}

export interface ExtractionSessionItem {
  session_id: number;
  filename: string;
  file_type: string;
  extraction_engine: string;
  detected_columns: string[];
  suggested_fields: string[];
  row_count: number;
  created_at: string;
}

export interface OrgItemInput {
  source_sku: string;
  source_name: string;
  source_category?: string;
  source_unit?: string;
  source_description?: string;
}

export interface InvoiceLineItem {
  id?: number;
  item_name: string;
  sku: string;
  quantity: number;
  mrp: number;
  unit_price: number;
  gst_percent: number;
  gst_amount: number;
  line_total: number;
  mrp_ok: boolean;
  gst_ok: boolean;
}

export interface InvoiceRecord {
  id: number;
  invoice_type: "sales" | "purchase";
  invoice_number: string;
  invoice_date: string;
  party_name: string;
  gstin: string;
  subtotal: number;
  gst_total: number;
  grand_total: number;
  source_filename: string;
  file_type: string;
  status: "extracted" | "verified";
  extraction_engine?: string;
  raw_text?: string;
  custom_data: Record<string, string>;
  validation_notes: string;
  created_at: string;
  items: InvoiceLineItem[];
}

const API_BASE = "/api";

async function request<T>(path: string, init: RequestInit = {}, token?: string | null): Promise<T> {
  const headers = new Headers(init.headers);
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }
  if (!(init.body instanceof FormData) && !headers.has("Content-Type") && init.body) {
    headers.set("Content-Type", "application/json");
  }

  const res = await fetch(`${API_BASE}${path}`, { ...init, headers });
  if (!res.ok) {
    let detail = `Request failed (${res.status})`;
    try {
      const data = await res.json();
      if (typeof data?.detail === "string") detail = data.detail;
      else if (Array.isArray(data?.detail) && data.detail[0]?.msg) detail = data.detail[0].msg;
    } catch {
      // ignore json parse error
    }
    throw new Error(detail);
  }
  return res.json() as Promise<T>;
}

export const api = {
  health: () => request<{ status: string }>("/health", { method: "POST" }),

  register: (organization_name: string, email: string, password: string) =>
    request<AuthResponse>("/auth/register", {
      method: "POST",
      body: JSON.stringify({ organization_name, email, password }),
    }),

  login: (email: string, password: string) =>
    request<AuthResponse>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    }),

  salesDashboard: (token: string) =>
    request<SalesDashboard>("/dashboard/sales", { method: "POST" }, token),

  inventoryDashboard: (token: string) =>
    request<{ reorder: InventoryItem[] }>("/dashboard/inventory", { method: "POST" }, token),

  pendingOrders: (token: string) =>
    request<{ orders: PendingOrder[] }>("/dashboard/orders/pending", { method: "POST" }, token),

  uploadOrders: (token: string, file: File) => {
    const form = new FormData();
    form.append("file", file);
    return request<UploadOrdersResult>("/upload/orders", { method: "POST", body: form }, token);
  },

  uploadProducts: (token: string, file: File) => {
    const form = new FormData();
    form.append("file", file);
    return request<UploadProductsResult>("/upload/products", { method: "POST", body: form }, token);
  },

  chat: (token: string, question: string) =>
    request<ChatResult>("/ai/chat", { method: "POST", body: JSON.stringify({ question }) }, token),

  history: (token: string) => request<ChatHistoryItem[]>("/ai/history", { method: "POST" }, token),

  businessCategories: (token: string) =>
    request<{ categories: BusinessCategoryCount[] }>(
      "/automap/categories/list",
      { method: "POST" },
      token
    ),

  adminOverview: (token: string) =>
    request<AdminOverview>("/automap/admin/overview", { method: "POST" }, token),

  adminSeedMultiBusiness: (token: string) =>
    request<{ added: number; skipped: number; categories: BusinessCategoryCount[] }>(
      "/automap/admin/master-items/seed-multi",
      { method: "POST" },
      token
    ),

  adminUploadMasterItems: (token: string, file: File, businessCategory: string) => {
    const form = new FormData();
    form.append("file", file);
    return request<{ added: number; updated: number; business_category: string; categories: BusinessCategoryCount[] }>(
      `/automap/admin/master-items/upload?business_category=${encodeURIComponent(businessCategory)}`,
      { method: "POST", body: form },
      token
    );
  },

  adminDeleteCategory: (token: string, businessCategory: string) =>
    request<{ deleted_count: number; business_category: string; categories: BusinessCategoryCount[] }>(
      "/automap/admin/master-items/delete-category",
      { method: "POST", body: JSON.stringify({ business_category: businessCategory }) },
      token
    ),

  masterItems: (token: string, q = "", limit = 100, businessCategory = "") =>
    request<{ total: number; items: MasterItem[] }>(
      "/automap/master-items/list",
      { method: "POST", body: JSON.stringify({ business_category: businessCategory, q, limit }) },
      token
    ),

  createMasterItem: (
    token: string,
    payload: { business_category: string; master_code: string; name: string; category: string; unit: string; description: string }
  ) =>
    request<MasterItem>(
      "/automap/master-items/create",
      { method: "POST", body: JSON.stringify(payload) },
      token
    ),

  mappings: (token: string, status = "all", q = "", limit = 50, offset = 0, businessCategory = "") =>
    request<{ summary: AutoMapSummary; filtered_total: number; mappings: OrgItemMapping[] }>(
      "/automap/mappings/list",
      { method: "POST", body: JSON.stringify({ business_category: businessCategory, status, q, limit, offset }) },
      token
    ),

  loadOrgItems: (
    token: string,
    payload: { business_category: string; business_type: string; auto_run: boolean; items: OrgItemInput[] }
  ) =>
    request<{ added: number; updated: number; business_category: string; mapping_summary: Record<string, number> }>(
      "/automap/org-items",
      { method: "POST", body: JSON.stringify(payload) },
      token
    ),

  uploadOrgItems: (
    token: string,
    file: File,
    businessCategory: string,
    businessType: string,
    autoRun = true
  ) => {
    const form = new FormData();
    form.append("file", file);
    return request<{ added: number; updated: number; business_category: string; mapping_summary: Record<string, number> }>(
      `/automap/org-items/upload?business_category=${encodeURIComponent(businessCategory)}&business_type=${encodeURIComponent(businessType)}&auto_run=${autoRun}`,
      { method: "POST", body: form },
      token
    );
  },

  runAutoMap: (token: string, force = false, businessCategory = "") =>
    request<{ processed: number; auto_mapped: number; needs_review: number; unmapped: number }>(
      "/automap/run",
      { method: "POST", body: JSON.stringify({ force, business_category: businessCategory || null }) },
      token
    ),

  bulkApproveMappings: (
    token: string,
    payload: { item_ids?: number[]; approve_all_matched?: boolean; business_category?: string }
  ) =>
    request<{ approved_count: number; total_matched: number }>(
      "/automap/mappings/bulk-approve",
      { method: "POST", body: JSON.stringify(payload) },
      token
    ),

  updateMapping: (
    token: string,
    itemId: number,
    payload: { master_item_id?: number; mapping_status?: string; promote_to_master?: boolean }
  ) =>
    request<OrgItemMapping>(
      "/automap/mappings/update",
      { method: "POST", body: JSON.stringify({ item_id: itemId, ...payload }) },
      token
    ),

  invoiceConfig: (token: string, invoiceType: "sales" | "purchase") =>
    request<{ invoice_type: string; fields: string[] }>(
      "/invoices/config/get",
      { method: "POST", body: JSON.stringify({ invoice_type: invoiceType }) },
      token
    ),

  saveInvoiceConfig: (token: string, invoiceType: "sales" | "purchase", fields: string[]) =>
    request<{ invoice_type: string; fields: string[] }>(
      "/invoices/config/save",
      { method: "POST", body: JSON.stringify({ invoice_type: invoiceType, fields }) },
      token
    ),

  uploadInvoice: (token: string, file: File, invoiceType: "sales" | "purchase") => {
    const form = new FormData();
    form.append("file", file);
    return request<InvoiceRecord>(
      `/invoices/upload?invoice_type=${invoiceType}`,
      { method: "POST", body: form },
      token
    );
  },

  listInvoices: (token: string, invoiceType?: "sales" | "purchase") =>
    request<{ invoices: InvoiceRecord[] }>(
      "/invoices/list",
      { method: "POST", body: JSON.stringify({ invoice_type: invoiceType ?? null }) },
      token
    ),

  updateInvoice: (
    token: string,
    invoiceId: number,
    payload: Partial<Pick<InvoiceRecord, "invoice_number" | "invoice_date" | "party_name" | "gstin" | "status" | "custom_data">> & {
      items?: Partial<InvoiceLineItem>[];
    }
  ) =>
    request<InvoiceRecord>(
      "/invoices/update",
      { method: "POST", body: JSON.stringify({ invoice_id: invoiceId, ...payload }) },
      token
    ),

  deleteInvoice: (token: string, invoiceId: number) =>
    request<{ deleted: number }>(
      "/invoices/delete",
      { method: "POST", body: JSON.stringify({ invoice_id: invoiceId }) },
      token
    ),

  extractorUpload: (token: string, file: File) => {
    const form = new FormData();
    form.append("file", file);
    return request<ExtractionUploadResult>("/extractor/upload", { method: "POST", body: form }, token);
  },

  extractorExtract: (token: string, sessionId: number, fields: string[]) =>
    request<ExtractionOutputResult>(
      "/extractor/extract",
      { method: "POST", body: JSON.stringify({ session_id: sessionId, fields }) },
      token
    ),

  extractorExportBlob: async (token: string, sessionId: number, fields: string[], format: "csv" | "xlsx") => {
    const res = await fetch(`${API_BASE}/extractor/export`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ session_id: sessionId, fields, format }),
    });
    if (!res.ok) throw new Error(`Export failed (${res.status})`);
    return res.blob();
  },

  extractorAsk: (token: string, sessionId: number, question: string, mode: "non_rag" | "rag" = "non_rag") =>
    request<{ answer: string; retrieved_chunks: string[]; engine?: string; metrics?: Record<string, unknown> }>(
      "/extractor/ask",
      { method: "POST", body: JSON.stringify({ session_id: sessionId, question, mode }) },
      token
    ),

  extractorSendToAutomap: (
    token: string,
    sessionId: number,
    businessCategory = "Pharmacy",
    businessType = "b2b"
  ) =>
    request<{
      session_id: number;
      filename: string;
      added: number;
      updated: number;
      business_category: string;
      mapping_summary: Record<string, number>;
    }>(
      "/extractor/send-to-automap",
      {
        method: "POST",
        body: JSON.stringify({
          session_id: sessionId,
          business_category: businessCategory,
          business_type: businessType,
        }),
      },
      token
    ),

  extractorSessions: (token: string) =>
    request<{ sessions: ExtractionSessionItem[] }>("/extractor/sessions/list", { method: "POST" }, token),
};
