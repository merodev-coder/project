import { createContext, useContext, useEffect, useState, useCallback, type ReactNode } from 'react';
import { io, type Socket } from 'socket.io-client';
import { useData } from '@/context/DataContext';
import { getApiRoot } from '@/lib/aegisApi';

interface SocketContextValue {
  socket: Socket | null;
  connected: boolean;
  lastNotification: string | null;
}

const SocketContext = createContext<SocketContextValue | undefined>(undefined);

export function AegisSocketProvider({ children }: { children: ReactNode }) {
  const { token, isAuthenticated } = useData();
  const [socket, setSocket] = useState<Socket | null>(null);
  const [connected, setConnected] = useState(false);
  const [lastNotification, setLastNotification] = useState<string | null>(null);

  const pushNote = useCallback((text: string) => {
    setLastNotification(text);
  }, []);

  useEffect(() => {
    if (!token || !isAuthenticated) {
      setSocket((prev) => {
        if (prev) prev.disconnect();
        return null;
      });
      setConnected(false);
      return;
    }

    const url = getApiRoot();
    const s = io(url, {
      auth: { token },
      transports: ['websocket', 'polling'],
      reconnectionAttempts: 8,
      reconnectionDelay: 1200,
    });

    s.on('connect', () => {
      setConnected(true);
      if (import.meta.env.DEV) console.debug('[AegisSocket] connected', s.id);
    });

    s.on('disconnect', () => {
      setConnected(false);
      if (import.meta.env.DEV) console.debug('[AegisSocket] disconnected');
    });

    s.on('connected', (payload: unknown) => {
      if (import.meta.env.DEV) console.debug('[AegisSocket] server hello', payload);
    });

    s.on('chat:message', () => {
      pushNote('New AI chat message received');
    });

    s.on('audit:completed', (p: { threatCount?: number }) => {
      pushNote(`Audit completed (${p?.threatCount ?? 0} finding(s))`);
    });

    s.on('audit:failed', (p: { error?: string }) => {
      pushNote(`Audit failed: ${p?.error ?? 'unknown error'}`);
    });

    setSocket(s);
    return () => {
      s.disconnect();
    };
  }, [token, isAuthenticated, pushNote]);

  return (
    <SocketContext.Provider value={{ socket, connected, lastNotification }}>
      {children}
    </SocketContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAegisSocket() {
  const ctx = useContext(SocketContext);
  if (!ctx) throw new Error('useAegisSocket must be used within AegisSocketProvider');
  return ctx;
}
