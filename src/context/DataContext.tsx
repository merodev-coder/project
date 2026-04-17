import React, { createContext, useContext, useState, useCallback, useEffect } from 'react';
import type { User, AuthResponse, SignInFormData } from '@/types';

// ─── Base URL ─────────────────────────────────────────────────────────────────
// Reads from your .env:  VITE_API_URL=http://localhost:5000/api
// Falls back to localhost if the variable is not set.
const API_BASE = (import.meta as any).env?.VITE_API_URL ?? 'http://localhost:5000/api';

const TOKEN_KEY = 'aegis-token';
const USER_KEY  = 'aegis-user';

function mapServerUserToUser(u: Record<string, unknown>): User {
  const id = String(u.id ?? u._id ?? '');
  return {
    id,
    username: String(u.username ?? ''),
    role: (u.role as User['role']) ?? 'user',
    name: String(u.username ?? u.name ?? ''),
    email: u.email != null ? String(u.email) : undefined,
    lastLogin: u.lastLogin ? String(u.lastLogin) : undefined,
  };
}

// ─── Context type ─────────────────────────────────────────────────────────────
interface DataContextType {
  user:            User | null;
  token:           string | null;
  isAuthenticated: boolean;
  isInitializing:  boolean;
  login:  (username: string, password: string) => Promise<AuthResponse>;
  signin: (data: SignInFormData)               => Promise<AuthResponse>;
  logout: () => void;
}

const DataContext = createContext<DataContextType | undefined>(undefined);

// ─── Helper ───────────────────────────────────────────────────────────────────
function safeParse<T>(raw: string | null): T | null {
  if (!raw) return null;
  try { return JSON.parse(raw) as T; }
  catch { return null; }
}

// ─── Provider ─────────────────────────────────────────────────────────────────
export function DataProvider({ children }: { children: React.ReactNode }) {
  const [user,           setUser]           = useState<User | null>(null);
  const [token,          setToken]          = useState<string | null>(null);
  const [isInitializing, setIsInitializing] = useState(true);

  // ── Session helpers ──────────────────────────────────────────────────────
  const persistSession = useCallback((newToken: string, newUser: User) => {
    localStorage.setItem(TOKEN_KEY, newToken);
    localStorage.setItem(USER_KEY, JSON.stringify(newUser));
    setToken(newToken);
    setUser(newUser);
  }, []);

  const clearSession = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    setToken(null);
    setUser(null);
  }, []);

  // ── Rehydrate session: validate JWT with GET /api/auth/me when possible ───
  useEffect(() => {
    let cancelled = false;

    const bootstrap = async () => {
      const storedToken = localStorage.getItem(TOKEN_KEY);
      const storedUser = safeParse<User>(localStorage.getItem(USER_KEY));

      if (!storedToken) {
        if (!cancelled) setIsInitializing(false);
        return;
      }

      setToken(storedToken);
      if (storedUser) setUser(storedUser);

      try {
        const res = await fetch(`${API_BASE}/auth/me`, {
          method: 'GET',
          headers: {
            Authorization: `Bearer ${storedToken}`,
            'Content-Type': 'application/json',
          },
        });
        const data = (await res.json()) as { success?: boolean; user?: Record<string, unknown> };

        if (cancelled) return;

        if (res.status === 401 || !data.success || !data.user) {
          clearSession();
          if (import.meta.env.DEV) console.debug('[AegisAuth] session cleared (invalid token)');
        } else {
          const apiUser = mapServerUserToUser(data.user);
          persistSession(storedToken, apiUser);
          if (import.meta.env.DEV) console.debug('[AegisAuth] session validated via /auth/me');
        }
      } catch {
        if (import.meta.env.DEV) console.debug('[AegisAuth] /auth/me unreachable; keeping cached session');
        if (!cancelled && storedUser) {
          setToken(storedToken);
          setUser(storedUser);
        }
      } finally {
        if (!cancelled) setIsInitializing(false);
      }
    };

    void bootstrap();
    return () => {
      cancelled = true;
    };
  }, [clearSession, persistSession]);

  // ── login ────────────────────────────────────────────────────────────────
  // POST /api/auth/login  { email, password } — email field may hold email or username
  const login = useCallback(async (
    usernameOrEmail: string,
    password: string,
  ): Promise<AuthResponse> => {
    try {
      const res = await fetch(`${API_BASE}/auth/login`, {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ email: usernameOrEmail, password }),
      });

      const data = await res.json();

      if (res.ok && data.success) {
        const apiUser = mapServerUserToUser(data.user as Record<string, unknown>);
        persistSession(data.token, apiUser);
        return { success: true, user: apiUser, token: data.token, message: data.message };
      }

      return {
        success: false,
        error:   data.message ?? 'Login failed',
        message: data.message ?? 'Invalid credentials',
      };
    } catch {
      return {
        success: false,
        error:   'Cannot reach the server. Is the backend running on port 5000?',
        message: 'Network error',
      };
    }
  }, [persistSession]);

  // ── signin (register) ────────────────────────────────────────────────────
  // POST /api/auth/register  { username, email, password }
  const signin = useCallback(async (data: SignInFormData): Promise<AuthResponse> => {
    try {
      const res = await fetch(`${API_BASE}/auth/register`, {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: data.username,
          email:    data.email,
          password: data.password,
        }),
      });

      const json = (await res.json()) as {
        success?: boolean;
        message?: string;
        errors?: Array<{ field?: string; message?: string; msg?: string }>;
        user?: Record<string, unknown>;
        token?: string;
      };

      if (res.ok && json.success) {
        const apiUser = mapServerUserToUser(json.user as Record<string, unknown>);
        persistSession(json.token as string, apiUser);
        return { success: true, user: apiUser, token: json.token, message: json.message };
      }

      const detail =
        Array.isArray(json.errors) && json.errors.length
          ? json.errors.map((e) => e.message || e.msg).filter(Boolean).join(' ')
          : json.message;

      return {
        success: false,
        error:   detail ?? 'Registration failed',
        message: detail ?? 'Could not create account',
      };
    } catch {
      return {
        success: false,
        error:   'Cannot reach the server. Is the backend running on port 5000?',
        message: 'Network error',
      };
    }
  }, [persistSession]);

  // ── logout ───────────────────────────────────────────────────────────────
  const logout = useCallback(() => {
    const currentToken = localStorage.getItem(TOKEN_KEY);
    if (currentToken) {
      // Fire-and-forget — tells backend to log the event
      fetch(`${API_BASE}/auth/logout`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${currentToken}`,
        },
      }).catch(() => {});
    }
    clearSession();
  }, [clearSession]);

  return (
    <DataContext.Provider
      value={{
        user,
        token,
        isAuthenticated: !!user && !!token,
        isInitializing,
        login,
        signin,
        logout,
      }}
    >
      {children}
    </DataContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useData() {
  const context = useContext(DataContext);
  if (context === undefined) {
    throw new Error('useData must be used within a DataProvider');
  }
  return context;
}
