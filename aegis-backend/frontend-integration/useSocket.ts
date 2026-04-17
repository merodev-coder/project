// ============================================================
// PLACE THIS FILE IN YOUR FRONTEND:
// src/hooks/useSocket.ts
// ============================================================
import { useEffect, useRef, useCallback } from "react";
import { io, Socket } from "socket.io-client";

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || "http://localhost:5000";

export const useSocket = () => {
  const socketRef = useRef<Socket | null>(null);

  const connect = useCallback(() => {
    const token = localStorage.getItem("aegis_token");
    if (!token) return;

    socketRef.current = io(SOCKET_URL, {
      auth: { token },
      transports: ["websocket", "polling"],
      reconnection: true,
      reconnectionAttempts: 5,
      reconnectionDelay: 1000,
    });

    socketRef.current.on("connect", () => {
      console.log("✅ Socket connected:", socketRef.current?.id);
    });

    socketRef.current.on("disconnect", (reason) => {
      console.log("⚠️ Socket disconnected:", reason);
    });

    socketRef.current.on("connect_error", (err) => {
      console.error("❌ Socket error:", err.message);
    });

    return socketRef.current;
  }, []);

  const disconnect = useCallback(() => {
    socketRef.current?.disconnect();
    socketRef.current = null;
  }, []);

  // Subscribe to live logs stream
  const subscribeLogs = useCallback(
    (callback: (log: any) => void) => {
      socketRef.current?.emit("logs:subscribe");
      socketRef.current?.on("logs:entry", callback);
      return () => {
        socketRef.current?.emit("logs:unsubscribe");
        socketRef.current?.off("logs:entry", callback);
      };
    },
    []
  );

  // Listen for audit completion events
  const onAuditCompleted = useCallback(
    (callback: (data: any) => void) => {
      socketRef.current?.on("audit:completed", callback);
      return () => socketRef.current?.off("audit:completed", callback);
    },
    []
  );

  // Listen for AI typing indicator in chat
  const onChatTyping = useCallback(
    (callback: (data: { chatId: string; isTyping: boolean }) => void) => {
      socketRef.current?.on("chat:typing", callback);
      return () => socketRef.current?.off("chat:typing", callback);
    },
    []
  );

  useEffect(() => {
    return () => {
      disconnect();
    };
  }, [disconnect]);

  return {
    socket: socketRef.current,
    connect,
    disconnect,
    subscribeLogs,
    onAuditCompleted,
    onChatTyping,
  };
};
