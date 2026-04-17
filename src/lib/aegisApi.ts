/**
 * Shared REST helpers for the Aegis backend (paths under /api).
 */

function envApiUrl(): string {
  // Check for VITE_API_URL environment variable first
  const envUrl = (import.meta as ImportMeta & { env: { VITE_API_URL?: string } }).env?.VITE_API_URL?.replace(/\/$/, '');
  if (envUrl) return envUrl;
  
  // Default fallback to port 5001 since that's where our backend runs
  return 'http://localhost:5001/api';
}

/** e.g. http://localhost:5001 */
export function getApiRoot(): string {
  const base = envApiUrl();
  return base.replace(/\/?api\/?$/i, '') || 'http://localhost:5001';
}

/** e.g. http://localhost:5000/api */
export function getApiBase(): string {
  const root = getApiRoot().replace(/\/$/, '');
  return `${root}/api`;
}

export interface DashboardSummaryResponse {
  success: boolean;
  summary: {
    totalAudits: number;
    todayAudits: number;
    totalThreats: number;
    criticalThreats: number;
    highThreats: number;
    securityScore: number;
  };
  auditsByType: Record<string, number>;
  recentAudits: Array<{
    _id?: string;
    type: string;
    title?: string;
    status: string;
    summary?: { totalThreats?: number };
    createdAt: string;
    completedAt?: string;
    processingTime?: number;
  }>;
  threatsByDay: Array<{ _id: string; threats: number; audits: number }>;
}

export interface ChatMessageResponse {
  success: boolean;
  chatId: string;
  userMessage: string;
  aiResponse: string;
  model?: string;
}

export interface AnalyzeAuditPayload {
  id: string;
  type: string;
  status: string;
  threats: Array<{
    id?: string;
    title: string;
    description?: string;
    severity: string;
    line?: number;
    category?: string;
    suggestion?: string;
  }>;
  summary?: {
    totalThreats?: number;
    critical?: number;
    high?: number;
    medium?: number;
    low?: number;
  };
  processingTime?: number;
  aiModel?: string;
  createdAt?: string;
  completedAt?: string;
}

export interface AnalyzeResponse {
  success: boolean;
  message?: string;
  audit: AnalyzeAuditPayload;
}

function formatApiError(data: unknown, status: number): string {
  if (data && typeof data === 'object') {
    const o = data as { message?: string; errors?: Array<{ field?: string; message?: string }> };
    if (o.errors?.length) {
      return o.errors.map((e) => `${e.field ?? 'field'}: ${e.message}`).join('; ');
    }
    if (o.message) return o.message;
  }
  return `Request failed (${status})`;
}

export async function apiFetchJson<T>(
  path: string,
  token: string | null,
  init: RequestInit = {},
): Promise<T> {
  const base = getApiBase();
  const url = `${base}${path.startsWith('/') ? path : `/${path}`}`;
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(init.headers as Record<string, string> | undefined),
  };
  if (token) headers.Authorization = `Bearer ${token}`;

  if (import.meta.env.DEV) {
    console.debug('[AegisAPI]', init.method ?? 'GET', url);
  }

  const res = await fetch(url, { ...init, headers });
  const text = await res.text();
  let data: unknown = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    throw new Error(`Invalid JSON from ${path}`);
  }

  if (!res.ok) {
    throw new Error(formatApiError(data, res.status));
  }

  return data as T;
}

export async function fetchDashboardSummary(token: string | null): Promise<DashboardSummaryResponse> {
  return apiFetchJson<DashboardSummaryResponse>('/dashboard/summary', token, { method: 'GET' });
}

export async function fetchSystemLogs(token: string | null, limit = 30) {
  return apiFetchJson<{ success: boolean; logs: unknown[] }>(
    `/dashboard/logs?limit=${limit}`,
    token,
    { method: 'GET' },
  );
}

export async function fetchChatList(token: string | null) {
  return apiFetchJson<{ success: boolean; chats: unknown[] }>('/chat', token, { method: 'GET' });
}

export async function sendChatMessage(
  token: string | null,
  body: { message: string; chatId?: string | null },
): Promise<ChatMessageResponse> {
  return apiFetchJson<ChatMessageResponse>('/chat/message', token, {
    method: 'POST',
    body: JSON.stringify({
      message: body.message,
      ...(body.chatId ? { chatId: body.chatId } : {}),
    }),
  });
}

/**
 * Stream a chat message from the backend SSE endpoint.
 * Calls the provided `onToken` callback for every token received,
 * and `onDone` when the stream finishes.
 *
 * Returns an AbortController so the caller can cancel mid-stream.
 */
export function streamChatMessage(
  token: string | null,
  body: { message: string; chatId?: string | null },
  callbacks: {
    onToken: (token: string) => void;
    onChatId?: (chatId: string) => void;
    onDone?: () => void;
    onError?: (error: string) => void;
  },
): AbortController {
  const controller = new AbortController();
  const base = getApiBase();
  const url = `${base}/chat/stream`;

  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;

  (async () => {
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          message: body.message,
          ...(body.chatId ? { chatId: body.chatId } : {}),
        }),
        signal: controller.signal,
      });

      if (!res.ok) {
        const text = await res.text();
        callbacks.onError?.(text || `HTTP ${res.status}`);
        return;
      }

      const reader = res.body!.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      // eslint-disable-next-line no-constant-condition
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });

        // SSE lines are separated by double newlines
        const parts = buffer.split('\n\n');
        buffer = parts.pop() || '';

        for (const part of parts) {
          const line = part.replace(/^data:\s*/, '').trim();
          if (!line) continue;

          // Final sentinel
          if (line === '[DONE]') {
            callbacks.onDone?.();
            return;
          }

          try {
            const parsed = JSON.parse(line) as {
              token?: string;
              chatId?: string;
              done?: boolean;
              error?: string;
            };

            if (parsed.error) {
              callbacks.onError?.(parsed.error);
              return;
            }

            if (parsed.chatId) {
              callbacks.onChatId?.(parsed.chatId);
            }

            if (parsed.token) {
              callbacks.onToken(parsed.token);
            }

            if (parsed.done) {
              callbacks.onDone?.();
              return;
            }
          } catch {
            // partial or malformed JSON line — skip
          }
        }
      }

      // Stream ended without [DONE] — treat as complete
      callbacks.onDone?.();
    } catch (err: unknown) {
      if ((err as Error).name === 'AbortError') return; // user cancelled
      callbacks.onError?.((err as Error).message || 'Stream failed');
    }
  })();

  return controller;
}

export async function analyzeCodeRequest(
  token: string | null,
  body: { code: string; language: string; title?: string },
): Promise<AnalyzeResponse> {
  return apiFetchJson<AnalyzeResponse>('/analyze/code', token, {
    method: 'POST',
    body: JSON.stringify({
      code: body.code,
      language: body.language,
      ...(body.title ? { title: body.title } : {}),
    }),
  });
}

export async function analyzeLogsRequest(
  token: string | null,
  body: { logs: string; title?: string },
): Promise<AnalyzeResponse> {
  return apiFetchJson<AnalyzeResponse>('/analyze/logs', token, {
    method: 'POST',
    body: JSON.stringify({
      logs: body.logs,
      ...(body.title ? { title: body.title } : {}),
    }),
  });
}

// ── Live Log Analysis ─────────────────────────────────────────────────────

export interface LiveLogEntry {
  time: string;
  ip: string;
  event: string;
  status: 'Success' | 'Fail';
}

export interface LiveLogThreat {
  id: string;
  type: string;
  severity: 'CRITICAL' | 'HIGH';
  ip: string;
  time: string;
  description: string;
  recommendation: string;
}

export interface LiveLogAnalysisResponse {
  success: boolean;
  sourceUrl?: string;
  summary: {
    total_logs: number;
    threats_found: number;
    critical_count: number;
  };
  live_logs: LiveLogEntry[];
  identified_threats: LiveLogThreat[];
}

export async function analyzeLiveLogsRaw(
  token: string | null,
  logs: string,
): Promise<LiveLogAnalysisResponse> {
  return apiFetchJson<LiveLogAnalysisResponse>('/analyze/live-logs', token, {
    method: 'POST',
    body: JSON.stringify({ logs }),
  });
}

export async function analyzeLiveLogsByUrl(
  token: string | null,
  url: string,
): Promise<LiveLogAnalysisResponse> {
  const response = await fetch(`${getApiBase()}/analyze/live-logs/fetch`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ url }),
  });

  if (!response.ok) {
    throw new Error(`Failed to fetch logs from URL: ${response.statusText}`);
  }

  return response.json();
};

// Proxy API functions to bypass CORS issues
export const proxyDiscordRequest = async (token: string, url: string, method: string = 'GET', data?: any) => {
  const response = await fetch(`${getApiBase()}/proxy/discord`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ url, method, data }),
  });

  if (!response.ok) {
    throw new Error(`Proxy request failed: ${response.statusText}`);
  }

  const result = await response.json();
  return result.data;
};

export const proxyGenericRequest = async (token: string, url: string, method: string = 'GET', data?: any, headers?: Record<string, string>) => {
  const response = await fetch(`${getApiBase()}/proxy/request`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ url, method, data, headers }),
  });

  if (!response.ok) {
    throw new Error(`Proxy request failed: ${response.statusText}`);
  }

  const result = await response.json();
  return result.data;
};

// Public proxy (no authentication required)
export const proxyDiscordPublic = async (url: string, method: string = 'GET', data?: any) => {
  const response = await fetch(`${getApiBase()}/proxy/discord-public`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ url, method, data }),
  });

  if (!response.ok) {
    throw new Error(`Proxy request failed: ${response.statusText}`);
  }

  const result = await response.json();
  return result.data;
};

export async function fetchHealth(): Promise<{
  status: string;
  services?: { database?: { status?: string }; ai?: { status?: string } };
}> {
  const root = getApiRoot();
  const res = await fetch(`${root.replace(/\/$/, '')}/api/health`);
  const data = (await res.json()) as {
    status: string;
    services?: { database?: { status?: string }; ai?: { status?: string } };
  };
  return data;
}

export function auditScoreFromSummary(summary?: {
  critical?: number;
  high?: number;
  medium?: number;
}): number {
  const c = summary?.critical ?? 0;
  const h = summary?.high ?? 0;
  const m = summary?.medium ?? 0;
  const penalty = c * 20 + h * 10 + m * 3;
  return Math.max(0, Math.min(100, 100 - penalty));
}

export function mapAuditThreatsToUi(
  threats: AnalyzeAuditPayload['threats'],
): Array<{
  level: 'critical' | 'high' | 'medium' | 'low' | 'info';
  category: string;
  description: string;
  recommendation: string;
}> {
  return (threats || []).map((t) => {
    const sev = (t.severity || 'medium').toLowerCase();
    const level =
      sev === 'critical' || sev === 'high' || sev === 'medium' || sev === 'low' || sev === 'info'
        ? sev
        : 'medium';
    return {
      level,
      category: t.category || t.title || 'Finding',
      description: t.description || t.title || '',
      recommendation: t.suggestion || 'Review and remediate according to secure coding guidelines.',
    };
  });
}
