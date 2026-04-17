// ============================================================
// PLACE THIS FILE IN YOUR FRONTEND:
// src/services/api.ts
// ============================================================
import axios from "axios";

const BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api";

// ─── Axios Instance ──────────────────────────────────────────────────────────
const api = axios.create({
  baseURL: BASE_URL,
  headers: { "Content-Type": "application/json" },
  withCredentials: true,
});

// ─── Request Interceptor: attach JWT ────────────────────────────────────────
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem("aegis_token");
    if (token) config.headers.Authorization = `Bearer ${token}`;
    return config;
  },
  (error) => Promise.reject(error)
);

// ─── Response Interceptor: handle 401 ───────────────────────────────────────
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem("aegis_token");
      localStorage.removeItem("aegis_user");
      window.location.href = "/login";
    }
    return Promise.reject(error);
  }
);

// ============================================================
// AUTH
// ============================================================
export const authAPI = {
  register: (data: { username: string; email: string; password: string }) =>
    api.post("/auth/register", data),

  login: (data: { email: string; password: string }) =>
    api.post("/auth/login", data),

  me: () => api.get("/auth/me"),

  logout: () => api.post("/auth/logout"),

  changePassword: (data: { currentPassword: string; newPassword: string }) =>
    api.put("/auth/change-password", data),
};

// ============================================================
// ANALYZE
// ============================================================
export const analyzeAPI = {
  code: (data: { code: string; language?: string; title?: string }) =>
    api.post("/analyze/code", data),

  logs: (data: { logs: string; title?: string }) =>
    api.post("/analyze/logs", data),
};

// ============================================================
// AUDITS
// ============================================================
export const auditAPI = {
  getHistory: (params?: { page?: number; limit?: number; type?: string }) =>
    api.get("/audits", { params }),

  getById: (id: string) => api.get(`/audits/${id}`),

  delete: (id: string) => api.delete(`/audits/${id}`),
};

// ============================================================
// CHAT
// ============================================================
export const chatAPI = {
  getAll: () => api.get("/chat"),

  getById: (id: string) => api.get(`/chat/${id}`),

  sendMessage: (data: { message: string; chatId?: string }) =>
    api.post("/chat/message", data),

  delete: (id: string) => api.delete(`/chat/${id}`),

  clear: (id: string) => api.delete(`/chat/${id}/messages`),
};

// ============================================================
// DASHBOARD
// ============================================================
export const dashboardAPI = {
  getSummary: () => api.get("/dashboard/summary"),

  getLogs: (params?: { limit?: number; level?: string }) =>
    api.get("/dashboard/logs", { params }),
};

// ============================================================
// HEALTH
// ============================================================
export const healthAPI = {
  check: () => api.get("/health"),
};

export default api;
