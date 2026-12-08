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
  health: () => request<{ status: string }>("/health"),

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

  salesDashboard: (token: string) => request<SalesDashboard>("/dashboard/sales", {}, token),

  inventoryDashboard: (token: string) =>
    request<{ reorder: InventoryItem[] }>("/dashboard/inventory", {}, token),

  pendingOrders: (token: string) =>
    request<{ orders: PendingOrder[] }>("/dashboard/orders/pending", {}, token),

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

  history: (token: string) => request<ChatHistoryItem[]>("/ai/history", {}, token),
};
