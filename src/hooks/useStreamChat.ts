import { useCallback, useRef, useState } from 'react';
import { streamChatMessage } from '@/lib/aegisApi';

export interface StreamMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  metadata?: {
    processingTime?: number;
    model?: string;
    tokens?: number;
  };
}

interface UseStreamChatOptions {
  token: string | null;
}

/**
 * React hook that manages a streaming chat conversation.
 *
 * - Appends the user message immediately.
 * - Opens an SSE stream to /api/chat/stream and appends tokens to
 *   the assistant message as they arrive (real-time typing effect).
 * - Exposes `abort()` to let the user cancel a running stream.
 */
export function useStreamChat({ token }: UseStreamChatOptions) {
  const [messages, setMessages] = useState<StreamMessage[]>([]);
  const [chatId, setChatId] = useState<string | null>(null);
  const [isStreaming, setIsStreaming] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  const sendMessage = useCallback(
    (messageContent: string) => {
      if (!messageContent.trim() || isStreaming) return;

      // 1) Append user message
      const userMsg: StreamMessage = {
        id: Date.now().toString(),
        role: 'user',
        content: messageContent,
        timestamp: new Date().toISOString(),
      };

      // 2) Create placeholder for assistant (empty, will fill via tokens)
      const assistantId = `${Date.now()}-assistant`;
      const assistantMsg: StreamMessage = {
        id: assistantId,
        role: 'assistant',
        content: '',
        timestamp: new Date().toISOString(),
      };

      setMessages((prev) => [...prev, userMsg, assistantMsg]);
      setIsStreaming(true);

      // 3) Start the stream
      const controller = streamChatMessage(
        token,
        { message: messageContent, chatId },
        {
          onChatId: (id) => setChatId(id),

          onToken: (tk) => {
            // Append token to the last assistant message
            setMessages((prev) => {
              const updated = [...prev];
              const last = updated[updated.length - 1];
              if (last && last.id === assistantId) {
                updated[updated.length - 1] = {
                  ...last,
                  content: last.content + tk,
                };
              }
              return updated;
            });
          },

          onDone: () => {
            setIsStreaming(false);
            abortRef.current = null;
          },

          onError: (error) => {
            // Replace placeholder content with error
            setMessages((prev) => {
              const updated = [...prev];
              const last = updated[updated.length - 1];
              if (last && last.id === assistantId && !last.content) {
                updated[updated.length - 1] = {
                  ...last,
                  content: `Error: ${error}`,
                };
              }
              return updated;
            });
            setIsStreaming(false);
            abortRef.current = null;
          },
        },
      );

      abortRef.current = controller;
    },
    [token, chatId, isStreaming],
  );

  const abort = useCallback(() => {
    abortRef.current?.abort();
    setIsStreaming(false);
    abortRef.current = null;
  }, []);

  const clearMessages = useCallback(() => {
    setMessages([]);
    setChatId(null);
  }, []);

  return { messages, isStreaming, chatId, sendMessage, abort, clearMessages };
}
