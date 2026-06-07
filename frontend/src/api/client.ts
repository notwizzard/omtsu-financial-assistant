import { getDeviceId } from "../lib/device";
import type {
  AnalyticsRange,
  AnalyticsSummary,
  ChatMessage,
  Expense,
  ExpensePage,
  ExpenseUpdate,
  OnboardingProfile,
  Upload,
  User,
} from "./types";

const BASE = import.meta.env.VITE_API_BASE ?? "";

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set("X-Device-Id", getDeviceId());
  if (!(init.body instanceof FormData)) {
    headers.set("Content-Type", "application/json");
  }
  const res = await fetch(`${BASE}${path}`, { ...init, headers });
  if (!res.ok) {
    let detail = res.statusText;
    try {
      const data = await res.json();
      detail = data.detail ?? detail;
    } catch {
      /* ignore */
    }
    throw new Error(typeof detail === "string" ? detail : "Ошибка запроса");
  }
  if (res.status === 204) return undefined as T;
  return res.json();
}

export const api = {
  getMe: () => request<User>("/api/users/me"),

  saveOnboarding: (profile: OnboardingProfile) =>
    request<User>("/api/users/me/onboarding", {
      method: "PUT",
      body: JSON.stringify({ profile }),
    }),

  createUpload: (form: FormData) =>
    request<Upload>("/api/uploads", { method: "POST", body: form }),

  listUploads: () => request<Upload[]>("/api/uploads"),

  getUpload: (id: string) => request<Upload>(`/api/uploads/${id}`),

  analyticsSummary: (params: {
    start: string;
    end: string;
    categories?: string[];
    necessities?: string[];
  }) => {
    const q = new URLSearchParams();
    q.set("start", params.start);
    q.set("end", params.end);
    (params.categories ?? []).forEach((c) => q.append("categories", c));
    (params.necessities ?? []).forEach((n) => q.append("necessities", n));
    return request<AnalyticsSummary>(`/api/analytics/summary?${q.toString()}`);
  },

  analyticsRange: () => request<AnalyticsRange>("/api/analytics/range"),

  listExpenses: (params: {
    start: string;
    end: string;
    categories?: string[];
    necessities?: string[];
    limit?: number;
    offset?: number;
  }) => {
    const q = new URLSearchParams();
    q.set("start", params.start);
    q.set("end", params.end);
    (params.categories ?? []).forEach((c) => q.append("categories", c));
    (params.necessities ?? []).forEach((n) => q.append("necessities", n));
    q.set("limit", String(params.limit ?? 20));
    q.set("offset", String(params.offset ?? 0));
    return request<ExpensePage>(`/api/expenses?${q.toString()}`);
  },

  updateExpense: (id: string, patch: ExpenseUpdate) =>
    request<Expense>(`/api/expenses/${id}`, {
      method: "PATCH",
      body: JSON.stringify(patch),
    }),

  chatStatus: () => request<{ available: boolean }>("/api/chat/status"),

  sendChat: (message: string, history: ChatMessage[]) =>
    request<ChatMessage>("/api/chat/message", {
      method: "POST",
      body: JSON.stringify({ message, history }),
    }),
};
